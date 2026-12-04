import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import type { Database } from "@/db/client";
import { memberships, rolePermissions, users } from "@/db/schema";
import type { UserSummary } from "./contract";
import { AccessDeniedError, NotFoundError } from "./errors";
import { withDomainErrors } from "./guards";
import { emailSchema, idSchema, nameSchema, parseInput } from "./validation";

const createUserSchema = z.object({ name: nameSchema, email: emailSchema }).strict();
const updateUserSchema = z.object({ name: nameSchema }).strict();

const userSummaryColumns = { id: users.id, name: users.name, email: users.email, status: users.status };

/** Creates an account with a normalized email. Better Auth sign-up creates the same rows. */
export async function createUser(db: Database, input: z.input<typeof createUserSchema>): Promise<UserSummary> {
  const { name, email } = parseInput(createUserSchema, input);
  return withDomainErrors(async () => {
    const [user] = await db.insert(users).values({ id: randomUUID(), name, email }).returning(userSummaryColumns);
    if (!user) throw new Error("insert returned no row");
    return user;
  });
}

const targetMembership = alias(memberships, "target_membership");
const actorMembership = alias(memberships, "actor_membership");
const actorAccount = alias(users, "actor_account");

/**
 * A profile is visible to its owner, and to anyone who can read the directory of a club
 * the person belongs to. Everyone else gets ACCESS_DENIED, whether or not the user exists.
 */
export async function getUser(db: Database, actorId: string, userId: string): Promise<UserSummary> {
  const actor = parseInput(idSchema, actorId);
  const id = parseInput(idSchema, userId);

  if (actor !== id) {
    const [sharedClub] = await db
      .select({ clubId: targetMembership.clubId })
      .from(targetMembership)
      .innerJoin(actorMembership, eq(actorMembership.clubId, targetMembership.clubId))
      .innerJoin(actorAccount, eq(actorAccount.id, actorMembership.userId))
      .innerJoin(
        rolePermissions,
        and(eq(rolePermissions.role, actorMembership.role), eq(rolePermissions.permission, "members.read")),
      )
      .where(
        and(
          eq(targetMembership.userId, id),
          eq(actorMembership.userId, actor),
          eq(actorMembership.status, "active"),
          eq(actorAccount.status, "active"),
        ),
      )
      .limit(1);
    if (!sharedClub) throw new AccessDeniedError("You can only see people from your own clubs");
  }

  const [user] = await db.select(userSummaryColumns).from(users).where(eq(users.id, id));
  if (!user) throw new NotFoundError("User not found");
  return user;
}

/** Global account fields belong to their owner: only the person themselves may edit them. */
export async function updateUser(
  db: Database,
  actorId: string,
  userId: string,
  changes: z.input<typeof updateUserSchema>,
): Promise<UserSummary> {
  const actor = parseInput(idSchema, actorId);
  const id = parseInput(idSchema, userId);
  const { name } = parseInput(updateUserSchema, changes);
  if (actor !== id) throw new AccessDeniedError("Only the account owner can edit it");

  const [user] = await db
    .update(users)
    .set({ name, updatedAt: new Date() })
    .where(eq(users.id, id))
    .returning(userSummaryColumns);
  if (!user) throw new NotFoundError("User not found");
  return user;
}
