import { randomUUID } from "node:crypto";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "@/db/client";
import { clubs, memberships, users } from "@/db/schema";
import type { ClubSummary, MyClub } from "./contract";
import { AccessDeniedError, NotFoundError } from "./errors";
import { recordAudit, withDomainErrors } from "./guards";
import { idSchema, nameSchema, parseInput } from "./validation";

const createClubSchema = z
  .object({
    name: nameSchema,
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .max(60)
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, digits and single hyphens"),
  })
  .strict();

const clubSummaryColumns = { id: clubs.id, slug: clubs.slug, name: clubs.name };

/** Creates the club and makes the actor its first active ADMIN, atomically. */
export async function createClub(
  db: Database,
  actorId: string,
  input: z.input<typeof createClubSchema>,
): Promise<ClubSummary> {
  const actor = parseInput(idSchema, actorId);
  const { name, slug } = parseInput(createClubSchema, input);
  return withDomainErrors(() =>
    db.transaction(async (tx) => {
      const [account] = await tx.select({ status: users.status }).from(users).where(eq(users.id, actor));
      if (account?.status !== "active") throw new AccessDeniedError("Only active accounts can create clubs");

      const [club] = await tx.insert(clubs).values({ id: randomUUID(), name, slug }).returning(clubSummaryColumns);
      if (!club) throw new Error("insert returned no row");
      await tx.insert(memberships).values({
        id: randomUUID(),
        userId: actor,
        clubId: club.id,
        role: "ADMIN",
        status: "active",
      });
      await recordAudit(tx, { clubId: club.id, actorId: actor, action: "club.created", targetUserId: actor });
      return club;
    }),
  );
}

export async function getClub(db: Database, clubId: string): Promise<ClubSummary> {
  const id = parseInput(idSchema, clubId);
  const [club] = await db.select(clubSummaryColumns).from(clubs).where(eq(clubs.id, id));
  if (!club) throw new NotFoundError("Club not found");
  return club;
}

export async function getClubBySlug(db: Database, slug: string): Promise<ClubSummary> {
  const value = parseInput(z.string().trim().toLowerCase().min(1).max(60), slug);
  const [club] = await db.select(clubSummaryColumns).from(clubs).where(eq(clubs.slug, value));
  if (!club) throw new NotFoundError("Club not found");
  return club;
}

/** Every club the actor belongs to, with their role and membership status there. */
export async function listMyClubs(db: Database, actorId: string): Promise<MyClub[]> {
  const actor = parseInput(idSchema, actorId);
  const rows = await db
    .select({ ...clubSummaryColumns, role: memberships.role, status: memberships.status })
    .from(memberships)
    .innerJoin(clubs, eq(clubs.id, memberships.clubId))
    .where(eq(memberships.userId, actor))
    .orderBy(asc(clubs.name));
  return rows as MyClub[];
}
