import { and, asc, eq, ilike, or, type SQL } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "@/db/client";
import { memberships, users } from "@/db/schema";
import { requirePermission } from "./access";
import type { MemberSummary } from "./contract";
import { escapeLikePattern, idSchema, membershipStatusSchema, parseInput, roleSchema } from "./validation";

const listMembersFiltersSchema = z
  .object({
    role: roleSchema.optional(),
    status: membershipStatusSchema.optional(),
    search: z.string().trim().max(100).optional(),
  })
  .strict();

export type ListMembersFilters = z.input<typeof listMembersFiltersSchema>;

/** Columns every public member result is built from: never credentials or hashes. */
const memberSummaryColumns = {
  userId: users.id,
  name: users.name,
  email: users.email,
  role: memberships.role,
  status: memberships.status,
};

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
    .select(memberSummaryColumns)
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(and(...conditions))
    .orderBy(asc(users.name));

  return rows as MemberSummary[];
}
