import { and, count, eq, ne } from "drizzle-orm";
import type { Database } from "@/db/client";
import { auditLog, clubs, memberships, users, type PermissionName } from "@/db/schema";
import { requirePermission } from "./access";
import type { MemberSummary } from "./contract";
import {
  ConflictError,
  DomainError,
  InvalidInputError,
  isDomainError,
  NotFoundError,
  PG_CHECK_VIOLATION,
  PG_FOREIGN_KEY_VIOLATION,
  PG_UNIQUE_VIOLATION,
  postgresErrorCode,
} from "./errors";
import { idSchema, parseInput } from "./validation";

type Membership = typeof memberships.$inferSelect;

export interface ClubContext {
  actorId: string;
  clubId: string;
  granted: PermissionName[];
}

/** Maps constraint violations that escape a write to domain errors. */
export async function withDomainErrors<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (isDomainError(error)) throw error;
    const translated = translateConstraintError(error);
    if (translated) throw translated;
    throw error;
  }
}

function translateConstraintError(error: unknown): DomainError | undefined {
  switch (postgresErrorCode(error)) {
    case PG_UNIQUE_VIOLATION:
      return new ConflictError("A record with the same unique value already exists");
    case PG_FOREIGN_KEY_VIOLATION:
      return new NotFoundError("A referenced record does not exist");
    case PG_CHECK_VIOLATION:
      return new InvalidInputError("The data breaks a database rule");
    default:
      return undefined;
  }
}

/**
 * Runs a membership write for one club. The club row is locked first, so every write
 * to the same club is serialized; the actor's permissions are then read inside the
 * transaction, after any concurrent change has committed.
 */
export function inClubTransaction<T>(
  db: Database,
  actorId: string,
  clubId: string,
  permission: PermissionName,
  work: (tx: Database, context: ClubContext) => Promise<T>,
): Promise<T> {
  const actor = parseInput(idSchema, actorId);
  const club = parseInput(idSchema, clubId);
  return withDomainErrors(() =>
    db.transaction(async (tx) => {
      await lockClub(tx, club);
      const granted = await requirePermission(tx, actor, club, permission);
      return work(tx, { actorId: actor, clubId: club, granted });
    }),
  );
}

export async function lockClub(tx: Database, clubId: string): Promise<boolean> {
  const rows = await tx.select({ id: clubs.id }).from(clubs).where(eq(clubs.id, clubId)).for("update");
  return rows.length > 0;
}

/** The target's membership inside the requested club, never in another club. */
export async function findMembership(tx: Database, clubId: string, userId: string): Promise<Membership> {
  const [membership] = await tx
    .select()
    .from(memberships)
    .where(and(eq(memberships.clubId, clubId), eq(memberships.userId, userId)));
  if (!membership) throw new NotFoundError("This person has no membership in this club", { userId });
  return membership;
}

export function isActiveAdmin(membership: Membership): boolean {
  return membership.role === "ADMIN" && membership.status === "active";
}

/** Refuses a change that would leave the club without an active ADMIN. */
export async function assertAnotherActiveAdmin(tx: Database, clubId: string, leavingUserId: string): Promise<void> {
  const [others] = await tx
    .select({ value: count() })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(
      and(
        eq(memberships.clubId, clubId),
        eq(memberships.role, "ADMIN"),
        eq(memberships.status, "active"),
        eq(users.status, "active"),
        ne(memberships.userId, leavingUserId),
      ),
    );
  if (!others || others.value === 0) {
    throw new ConflictError("The club needs at least one active ADMIN", { reason: "LAST_ACTIVE_ADMIN" });
  }
}

export async function memberSummary(tx: Database, clubId: string, userId: string): Promise<MemberSummary> {
  const [row] = await tx
    .select({
      userId: users.id,
      name: users.name,
      email: users.email,
      role: memberships.role,
      status: memberships.status,
    })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(and(eq(memberships.clubId, clubId), eq(memberships.userId, userId)));
  if (!row) throw new NotFoundError("This person has no membership in this club", { userId });
  return row as MemberSummary;
}

export async function recordAudit(
  tx: Database,
  entry: { clubId: string; actorId: string; action: string; targetUserId?: string; details?: Record<string, unknown> },
): Promise<void> {
  await tx.insert(auditLog).values({
    clubId: entry.clubId,
    actorId: entry.actorId,
    action: entry.action,
    targetUserId: entry.targetUserId,
    details: entry.details ?? {},
  });
}
