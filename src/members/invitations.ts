import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "@/db/client";
import { clubs, invitations, memberships, users } from "@/db/schema";
import type { ClubSummary, MemberSummary } from "./contract";
import { AccessDeniedError, ConflictError, NotFoundError } from "./errors";
import { inClubTransaction, lockClub, memberSummary, recordAudit, withDomainErrors } from "./guards";
import { emailSchema, idSchema, parseInput } from "./validation";

/** How long an invitation link stays valid. */
export const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** 32 random bytes, base64url: the secret part of the invitation link. */
const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

export interface CreatedInvitation {
  id: string;
  email: string;
  expiresAt: Date;
  /** Returned once to build the link. Only its SHA-256 is stored. */
  token: string;
}

export type InvitationState = "open" | "expired" | "accepted";

export interface InvitationPreview {
  club: ClubSummary;
  email: string;
  state: InvitationState;
  expiresAt: Date;
}

interface Clock {
  now?: Date;
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Invites an email that has no SEA account yet to join the club as a MEMBER. Needs members.create.
 * Inviting the same email again keeps a single invitation and issues a new link; the old link stops working.
 */
export async function inviteToClub(
  db: Database,
  actorId: string,
  clubId: string,
  email: string,
  { now = new Date() }: Clock = {},
): Promise<CreatedInvitation> {
  const address = parseInput(emailSchema, email);
  return inClubTransaction(db, actorId, clubId, "members.create", async (tx, context) => {
    const [account] = await tx.select({ id: users.id }).from(users).where(eq(users.email, address));
    if (account) {
      throw new ConflictError("This email already has an account: add it as a member", { reason: "ACCOUNT_EXISTS" });
    }

    const token = randomBytes(32).toString("base64url");
    const tokenHash = hashToken(token);
    const expiresAt = new Date(now.getTime() + INVITATION_TTL_MS);
    const [row] = await tx
      .insert(invitations)
      .values({
        id: randomUUID(),
        clubId: context.clubId,
        email: address,
        role: "MEMBER",
        tokenHash,
        invitedBy: context.actorId,
        expiresAt,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [invitations.clubId, invitations.email],
        targetWhere: isNull(invitations.acceptedAt),
        set: { tokenHash, expiresAt, invitedBy: context.actorId, updatedAt: now },
      })
      .returning({ id: invitations.id });
    if (!row) throw new Error("invitation upsert returned no row");

    await recordAudit(tx, {
      clubId: context.clubId,
      actorId: context.actorId,
      action: "invitation.created",
      details: { email: address },
    });
    return { id: row.id, email: address, expiresAt, token };
  });
}

/** What the invitation page may show to whoever holds the link. Null for unknown or malformed tokens. */
export async function getInvitationPreview(
  db: Database,
  token: string,
  { now = new Date() }: Clock = {},
): Promise<InvitationPreview | null> {
  const parsed = tokenSchema.safeParse(token);
  if (!parsed.success) return null;
  const [row] = await db
    .select({
      email: invitations.email,
      expiresAt: invitations.expiresAt,
      acceptedAt: invitations.acceptedAt,
      club: { id: clubs.id, slug: clubs.slug, name: clubs.name },
    })
    .from(invitations)
    .innerJoin(clubs, eq(clubs.id, invitations.clubId))
    .where(eq(invitations.tokenHash, hashToken(parsed.data)));
  if (!row) return null;
  const state: InvitationState = row.acceptedAt ? "accepted" : row.expiresAt <= now ? "expired" : "open";
  return { club: row.club, email: row.email, state, expiresAt: row.expiresAt };
}

/**
 * Accepts an invitation for the signed-in account. The account must be active, use the invited
 * email and have verified it. Consumes the invitation and creates the MEMBER membership atomically.
 */
export async function acceptInvitation(
  db: Database,
  actorId: string,
  token: string,
  { now = new Date() }: Clock = {},
): Promise<{ club: ClubSummary; member: MemberSummary }> {
  const actor = parseInput(idSchema, actorId);
  const tokenHash = hashToken(parseInput(tokenSchema, token));
  return withDomainErrors(() =>
    db.transaction(async (tx) => {
      const [found] = await tx
        .select({ clubId: invitations.clubId })
        .from(invitations)
        .where(eq(invitations.tokenHash, tokenHash));
      if (!found) throw new NotFoundError("Invitation not found", { reason: "INVITATION_NOT_FOUND" });

      // Same lock order as every club write (club row first, then the invitation) so two
      // operations on the same club can't deadlock.
      await lockClub(tx, found.clubId);
      const [invitation] = await tx
        .select()
        .from(invitations)
        .where(eq(invitations.tokenHash, tokenHash))
        .for("update");
      if (!invitation) throw new NotFoundError("Invitation not found", { reason: "INVITATION_NOT_FOUND" });
      if (invitation.acceptedAt) throw new ConflictError("This invitation was already used", { reason: "INVITATION_USED" });
      if (invitation.expiresAt <= now) throw new NotFoundError("This invitation expired", { reason: "INVITATION_EXPIRED" });

      const [account] = await tx
        .select({ email: users.email, emailVerified: users.emailVerified, status: users.status })
        .from(users)
        .where(eq(users.id, actor));
      if (!account || account.status !== "active") throw new AccessDeniedError("Only active accounts can accept invitations");
      if (account.email !== invitation.email) {
        throw new AccessDeniedError("This invitation is for another email", { reason: "EMAIL_MISMATCH" });
      }
      if (!account.emailVerified) {
        throw new AccessDeniedError("Verify the email before accepting", { reason: "EMAIL_NOT_VERIFIED" });
      }

      const [existing] = await tx
        .select({ id: memberships.id })
        .from(memberships)
        .where(and(eq(memberships.userId, actor), eq(memberships.clubId, invitation.clubId)));
      if (existing) throw new ConflictError("This person already has a membership in this club");

      await tx
        .insert(memberships)
        .values({ id: randomUUID(), userId: actor, clubId: invitation.clubId, role: "MEMBER", status: "active" });
      await tx
        .update(invitations)
        .set({ acceptedAt: now, acceptedBy: actor, updatedAt: now })
        .where(eq(invitations.id, invitation.id));
      await recordAudit(tx, {
        clubId: invitation.clubId,
        actorId: actor,
        action: "invitation.accepted",
        targetUserId: actor,
        details: { email: invitation.email },
      });

      const [club] = await tx
        .select({ id: clubs.id, slug: clubs.slug, name: clubs.name })
        .from(clubs)
        .where(eq(clubs.id, invitation.clubId));
      if (!club) throw new NotFoundError("Club not found");
      return { club, member: await memberSummary(tx, invitation.clubId, actor) };
    }),
  );
}

/** True while the email has an unexpired, unused invitation: the only case where sign-up is allowed. */
export async function hasOpenInvitation(
  db: Database,
  email: string,
  { now = new Date() }: Clock = {},
): Promise<boolean> {
  const parsed = emailSchema.safeParse(email);
  if (!parsed.success) return false;
  const [row] = await db
    .select({ id: invitations.id })
    .from(invitations)
    .where(and(eq(invitations.email, parsed.data), isNull(invitations.acceptedAt), gt(invitations.expiresAt, now)))
    .limit(1);
  return Boolean(row);
}
