import { randomUUID } from "node:crypto";
import { inArray, sql } from "drizzle-orm";
import type { Database } from "./client";
import { clubs, memberships, users, type MembershipStatus, type RoleName, type UserStatus } from "./schema";

export const SEED_CLUBS = [
  { slug: "inteligencia-artificial", name: "Inteligencia Artificial" },
  { slug: "robotica", name: "Robótica" },
  { slug: "ciberseguridad", name: "Ciberseguridad" },
] as const;

export type SeedClubSlug = (typeof SEED_CLUBS)[number]["slug"];

export const SEED_USERS = [
  { key: "lucia", name: "Lucía Martín", email: "lucia.martin@sea.example", status: "active", image: "/avatars/lucia.svg" },
  { key: "andres", name: "Andrés Romero", email: "andres.romero@sea.example", status: "active", image: "/avatars/andres.svg" },
  { key: "javier", name: "Javier Ruiz", email: "javier.ruiz@sea.example", status: "active", image: "/avatars/javier.svg" },
  { key: "pablo", name: "Pablo Torres", email: "pablo.torres@sea.example", status: "active", image: "/avatars/pablo.svg" },
  { key: "hugo", name: "Hugo Castillo", email: "hugo.castillo@sea.example", status: "inactive", image: "/avatars/hugo.svg" },
  { key: "diego", name: "Diego Fernández", email: "diego.fernandez@sea.example", status: "active", image: "/avatars/diego.svg" },
  { key: "irene", name: "Irene Alonso", email: "irene.alonso@sea.example", status: "active", image: "/avatars/irene.svg" },
  { key: "carmen", name: "Carmen Díaz", email: "carmen.diaz@sea.example", status: "active", image: "/avatars/carmen.svg" },
  { key: "marta", name: "Marta Gómez", email: "marta.gomez@sea.example", status: "active", image: "/avatars/marta.svg" },
  { key: "elena", name: "Elena Navarro", email: "elena.navarro@sea.example", status: "active", image: "/avatars/elena.svg" },
  { key: "sergio", name: "Sergio Moreno", email: "sergio.moreno@sea.example", status: "active", image: "/avatars/sergio.svg" },
  { key: "laura", name: "Laura Jiménez", email: "laura.jimenez@sea.example", status: "active", image: "/avatars/laura.svg" },
] as const satisfies readonly { key: string; name: string; email: string; status: UserStatus; image: string }[];

export type SeedUserKey = (typeof SEED_USERS)[number]["key"];

interface SeedMembership {
  user: SeedUserKey;
  club: SeedClubSlug;
  role: RoleName;
  status: MembershipStatus;
}

export const SEED_MEMBERSHIPS: readonly SeedMembership[] = [
  { user: "lucia", club: "robotica", role: "ADMIN", status: "active" },
  { user: "andres", club: "robotica", role: "ADMIN", status: "active" },
  { user: "javier", club: "robotica", role: "MANAGER", status: "active" },
  { user: "pablo", club: "robotica", role: "MEMBER", status: "active" },
  { user: "hugo", club: "robotica", role: "MEMBER", status: "active" },
  { user: "elena", club: "robotica", role: "MEMBER", status: "inactive" },

  { user: "diego", club: "ciberseguridad", role: "ADMIN", status: "active" },
  { user: "irene", club: "ciberseguridad", role: "MANAGER", status: "active" },
  { user: "lucia", club: "ciberseguridad", role: "MEMBER", status: "active" },
  { user: "laura", club: "ciberseguridad", role: "MEMBER", status: "active" },
  { user: "carmen", club: "ciberseguridad", role: "MEMBER", status: "pending" },

  { user: "marta", club: "inteligencia-artificial", role: "ADMIN", status: "active" },
  { user: "elena", club: "inteligencia-artificial", role: "MANAGER", status: "active" },
  { user: "laura", club: "inteligencia-artificial", role: "MEMBER", status: "active" },
  { user: "sergio", club: "inteligencia-artificial", role: "MEMBER", status: "inactive" },
  { user: "pablo", club: "inteligencia-artificial", role: "MEMBER", status: "pending" },
];

export interface SeedResult {
  clubIds: Record<SeedClubSlug, string>;
  userIds: Record<SeedUserKey, string>;
}

/**
 * Loads the demo clubs, users and memberships. Safe to run any number of times:
 * rows are matched on their natural keys (club slug, user email, user + club).
 */
export async function seedDemoData(db: Database): Promise<SeedResult> {
  return db.transaction(async (tx) => {
    await tx
      .insert(clubs)
      .values(SEED_CLUBS.map((club) => ({ id: randomUUID(), ...club })))
      .onConflictDoNothing({ target: clubs.slug });
    await tx
      .insert(users)
      .values(SEED_USERS.map(({ name, email, status, image }) => ({ id: randomUUID(), name, email, status, image })))
      .onConflictDoUpdate({ target: users.email, set: { image: sql`excluded.image` } });

    const clubRows = await tx
      .select({ id: clubs.id, slug: clubs.slug })
      .from(clubs)
      .where(inArray(clubs.slug, SEED_CLUBS.map((club) => club.slug)));
    const userRows = await tx
      .select({ id: users.id, email: users.email })
      .from(users)
      .where(inArray(users.email, SEED_USERS.map((user) => user.email)));

    const clubIds = Object.fromEntries(clubRows.map((row) => [row.slug, row.id])) as Record<SeedClubSlug, string>;
    const idByEmail = new Map(userRows.map((row) => [row.email, row.id]));
    const userIds = Object.fromEntries(
      SEED_USERS.map((user) => [user.key, idByEmail.get(user.email)]),
    ) as Record<SeedUserKey, string>;

    await tx
      .insert(memberships)
      .values(
        SEED_MEMBERSHIPS.map((membership) => ({
          id: randomUUID(),
          userId: userIds[membership.user],
          clubId: clubIds[membership.club],
          role: membership.role,
          status: membership.status,
        })),
      )
      .onConflictDoNothing({ target: [memberships.userId, memberships.clubId] });

    return { clubIds, userIds };
  });
}
