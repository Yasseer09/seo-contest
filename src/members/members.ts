import { randomUUID } from "node:crypto";
import { and, asc, eq, ilike, or, type SQL } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "@/db/client";
import { memberships, users, type RoleName } from "@/db/schema";
import { requirePermission } from "./access";
import type { MemberSummary } from "./contract";
import { AccessDeniedError, ConflictError, NotFoundError } from "./errors";
import {
  assertAnotherActiveAdmin,
  findMembership,
  inClubTransaction,
  isActiveAdmin,
  lockClub,
  memberSummary,
  recordAudit,
  withDomainErrors,
} from "./guards";
import {
  emailSchema,
  escapeLikePattern,
  idSchema,
  membershipStatusSchema,
  parseInput,
  roleSchema,
} from "./validation";

const listMembersFiltersSchema = z
  .object({
    role: roleSchema.optional(),
    status: membershipStatusSchema.optional(),
    search: z.string().trim().max(100).optional(),
  })
  .strict();

export type ListMembersFilters = z.input<typeof listMembersFiltersSchema>;

const addMemberSchema = z.union([
  z.object({ userId: idSchema }).strict(),
  z.object({ email: emailSchema }).strict(),
]);

export type AddMemberTarget = z.input<typeof addMemberSchema>;

const removeMemberSchema = z.object({ mode: z.enum(["deactivate", "delete"]) }).strict();

export type RemoveMemberOptions = z.input<typeof removeMemberSchema>;

export async function listMembers(
  db: Database,
  actorId: string,
  clubId: string,
  filters: ListMembersFilters = {},
): Promise<MemberSummary[]> {
  const club = parseInput(idSchema, clubId);
  const { role, status, search } = parseInput(listMembersFiltersSchema, filters);
  await requirePermission(db, actorId, club, "members.read");

  const conditions: SQL[] = [eq(memberships.clubId, club)];
  if (role) conditions.push(eq(memberships.role, role));
  if (status) conditions.push(eq(memberships.status, status));
  if (search) {
    const pattern = `%${escapeLikePattern(search)}%`;
    const matchesText = or(ilike(users.name, pattern), ilike(users.email, pattern));
    if (matchesText) conditions.push(matchesText);
  }

  const rows = await db
    .select({
      userId: users.id,
      name: users.name,
      email: users.email,
      image: users.image,
      role: memberships.role,
      status: memberships.status,
    })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(and(...conditions))
    .orderBy(asc(users.name));

  return rows as MemberSummary[];
}

/** Adds an existing account to the club as an active MEMBER. Other roles go through assignRole. */
export async function addMember(
  db: Database,
  actorId: string,
  clubId: string,
  target: AddMemberTarget,
): Promise<MemberSummary> {
  const who = parseInput(addMemberSchema, target);
  return inClubTransaction(db, actorId, clubId, "members.create", async (tx, context) => {
    const condition = "userId" in who ? eq(users.id, who.userId) : eq(users.email, who.email);
    const [user] = await tx.select({ id: users.id }).from(users).where(condition);
    if (!user) throw new NotFoundError("No account matches that person");

    await insertMembership(tx, { userId: user.id, clubId: context.clubId, status: "active" });
    await recordAudit(tx, { clubId: context.clubId, actorId: context.actorId, action: "member.added", targetUserId: user.id });
    return memberSummary(tx, context.clubId, user.id);
  });
}

/** The authenticated person asks to join: a pending MEMBER membership that grants nothing yet. */
export async function requestMembership(db: Database, actorId: string, clubId: string): Promise<MemberSummary> {
  const actor = parseInput(idSchema, actorId);
  const club = parseInput(idSchema, clubId);
  return withDomainErrors(() =>
    db.transaction(async (tx) => {
      if (!(await lockClub(tx, club))) throw new NotFoundError("Club not found");
      const [account] = await tx.select({ status: users.status }).from(users).where(eq(users.id, actor));
      if (account?.status !== "active") throw new AccessDeniedError("Only active accounts can join clubs");

      await insertMembership(tx, { userId: actor, clubId: club, status: "pending" });
      await recordAudit(tx, { clubId: club, actorId: actor, action: "membership.requested", targetUserId: actor });
      return memberSummary(tx, club, actor);
    }),
  );
}

/** pending → active. Approving a membership above MEMBER also needs roles.assign. */
export async function approveMembership(
  db: Database,
  actorId: string,
  clubId: string,
  targetUserId: string,
): Promise<MemberSummary> {
  const target = parseInput(idSchema, targetUserId);
  return inClubTransaction(db, actorId, clubId, "members.update", async (tx, context) => {
    const membership = await findMembership(tx, context.clubId, target);
    requireRoleAuthorityFor(membership.role, context.granted);
    if (membership.status !== "pending") throw new ConflictError("Only pending memberships can be approved");

    await setStatus(tx, membership.id, "active");
    await recordAudit(tx, {
      clubId: context.clubId,
      actorId: context.actorId,
      action: "membership.approved",
      targetUserId: target,
    });
    return memberSummary(tx, context.clubId, target);
  });
}

/** inactive → active. Reactivating a MANAGER or ADMIN also needs roles.assign. */
export async function reactivateMember(
  db: Database,
  actorId: string,
  clubId: string,
  targetUserId: string,
): Promise<MemberSummary> {
  const target = parseInput(idSchema, targetUserId);
  return inClubTransaction(db, actorId, clubId, "members.update", async (tx, context) => {
    const membership = await findMembership(tx, context.clubId, target);
    requireRoleAuthorityFor(membership.role, context.granted);
    if (membership.status !== "inactive") throw new ConflictError("Only inactive memberships can be reactivated");

    await setStatus(tx, membership.id, "active");
    await recordAudit(tx, {
      clubId: context.clubId,
      actorId: context.actorId,
      action: "member.reactivated",
      targetUserId: target,
    });
    return memberSummary(tx, context.clubId, target);
  });
}

export async function assignRole(
  db: Database,
  actorId: string,
  clubId: string,
  targetUserId: string,
  role: RoleName,
): Promise<MemberSummary> {
  const target = parseInput(idSchema, targetUserId);
  const newRole = parseInput(roleSchema, role);
  return inClubTransaction(db, actorId, clubId, "roles.assign", async (tx, context) => {
    const membership = await findMembership(tx, context.clubId, target);
    if (membership.role === newRole) return memberSummary(tx, context.clubId, target);
    if (isActiveAdmin(membership)) await assertAnotherActiveAdmin(tx, context.clubId, target);

    await tx
      .update(memberships)
      .set({ role: newRole, updatedAt: new Date() })
      .where(eq(memberships.id, membership.id));
    await recordAudit(tx, {
      clubId: context.clubId,
      actorId: context.actorId,
      action: "role.assigned",
      targetUserId: target,
      details: { from: membership.role, to: newRole },
    });
    return memberSummary(tx, context.clubId, target);
  });
}

/** Deactivates (keeps history) or deletes a membership. Returns the membership as it ends up. */
export async function removeMember(
  db: Database,
  actorId: string,
  clubId: string,
  targetUserId: string,
  options: RemoveMemberOptions,
): Promise<MemberSummary> {
  const target = parseInput(idSchema, targetUserId);
  const { mode } = parseInput(removeMemberSchema, options);
  return inClubTransaction(db, actorId, clubId, "members.delete", async (tx, context) => {
    const membership = await findMembership(tx, context.clubId, target);
    if (isActiveAdmin(membership)) await assertAnotherActiveAdmin(tx, context.clubId, target);
    const audit = { clubId: context.clubId, actorId: context.actorId, targetUserId: target };

    if (mode === "delete") {
      const removed = await memberSummary(tx, context.clubId, target);
      await tx.delete(memberships).where(eq(memberships.id, membership.id));
      await recordAudit(tx, { ...audit, action: "member.deleted", details: { role: membership.role } });
      return removed;
    }

    if (membership.status !== "inactive") {
      await setStatus(tx, membership.id, "inactive");
      await recordAudit(tx, { ...audit, action: "member.deactivated" });
    }
    return memberSummary(tx, context.clubId, target);
  });
}

function requireRoleAuthorityFor(role: RoleName, granted: readonly string[]): void {
  if (role !== "MEMBER" && !granted.includes("roles.assign")) {
    throw new AccessDeniedError(`Changing a ${role} membership needs roles.assign`, { permission: "roles.assign" });
  }
}

async function insertMembership(
  tx: Database,
  values: { userId: string; clubId: string; status: "pending" | "active" },
): Promise<void> {
  const [existing] = await tx
    .select({ id: memberships.id })
    .from(memberships)
    .where(and(eq(memberships.userId, values.userId), eq(memberships.clubId, values.clubId)));
  if (existing) throw new ConflictError("This person already has a membership in this club");
  await tx.insert(memberships).values({ id: randomUUID(), role: "MEMBER", ...values });
}

async function setStatus(tx: Database, membershipId: string, status: "active" | "inactive"): Promise<void> {
  await tx.update(memberships).set({ status, updatedAt: new Date() }).where(eq(memberships.id, membershipId));
}
