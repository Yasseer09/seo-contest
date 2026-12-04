import { randomUUID } from "node:crypto";
import { and, count, eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { postgresErrorCode } from "@/members/errors";
import { createTestDatabase, type TestDatabase } from "@/test/database";
import { clubs, memberships, rolePermissions, users } from "./schema";
import { seedDemoData, SEED_CLUBS, SEED_USERS } from "./seed";

let t: TestDatabase;

beforeEach(async () => {
  t = await createTestDatabase();
});

afterEach(async () => {
  await t.close();
});

async function sqlStateOf(operation: Promise<unknown>): Promise<string | undefined> {
  try {
    await operation;
    return undefined;
  } catch (error) {
    return postgresErrorCode(error);
  }
}

describe("database constraints", () => {
  it("enforces foreign keys on every connection", async () => {
    const insertOrphan = t.db.insert(memberships).values({
      id: randomUUID(),
      userId: "missing-user",
      clubId: t.seed.clubIds.robotica,
      role: "MEMBER",
      status: "active",
    });
    expect(await sqlStateOf(insertOrphan)).toBe("23503");
  });

  it("refuses a second membership for the same user and club", async () => {
    const duplicate = t.db.insert(memberships).values({
      id: randomUUID(),
      userId: t.seed.userIds.pablo,
      clubId: t.seed.clubIds.robotica,
      role: "ADMIN",
      status: "active",
    });
    expect(await sqlStateOf(duplicate)).toBe("23505");
  });

  it("refuses emails that are not normalized and duplicates of normalized ones", async () => {
    const shouting = t.db.insert(users).values({ id: randomUUID(), name: "Mayúsculas", email: "Upper@sea.example" });
    expect(await sqlStateOf(shouting)).toBe("23514");

    const duplicate = t.db.insert(users).values({ id: randomUUID(), name: "Copia", email: "lucia.martin@sea.example" });
    expect(await sqlStateOf(duplicate)).toBe("23505");
  });

  it("refuses unknown membership states, user states and roles", async () => {
    const badStatus = t.db.insert(memberships).values({
      id: randomUUID(),
      userId: t.seed.userIds.diego,
      clubId: t.seed.clubIds.robotica,
      role: "MEMBER",
      status: "banned" as never,
    });
    expect(await sqlStateOf(badStatus)).toBe("23514");

    const badUserStatus = t.db
      .update(users)
      .set({ status: "deleted" as never })
      .where(eq(users.id, t.seed.userIds.diego));
    expect(await sqlStateOf(badUserStatus)).toBe("23514");

    const badRole = t.db.insert(memberships).values({
      id: randomUUID(),
      userId: t.seed.userIds.diego,
      clubId: t.seed.clubIds.robotica,
      role: "OWNER" as never,
      status: "active",
    });
    expect(await sqlStateOf(badRole)).toBe("23503");
  });

  it("keys role_permissions on (role, permission)", async () => {
    const duplicate = t.db.insert(rolePermissions).values({ role: "MEMBER", permission: "members.read" });
    expect(await sqlStateOf(duplicate)).toBe("23505");
  });
});

describe("demo seed", () => {
  it("can run again without duplicating anything", async () => {
    await seedDemoData(t.db);
    await seedDemoData(t.db);

    const [clubCount] = await t.db.select({ value: count() }).from(clubs);
    const [userCount] = await t.db.select({ value: count() }).from(users);
    const [membershipCount] = await t.db.select({ value: count() }).from(memberships);
    expect(clubCount?.value).toBe(SEED_CLUBS.length);
    expect(userCount?.value).toBe(SEED_USERS.length);
    expect(membershipCount?.value).toBe(16);
  });

  it("gives every club at least one active ADMIN with an active account", async () => {
    for (const clubId of Object.values(t.seed.clubIds)) {
      const [admins] = await t.db
        .select({ value: count() })
        .from(memberships)
        .innerJoin(users, eq(users.id, memberships.userId))
        .where(
          and(
            eq(memberships.clubId, clubId),
            eq(memberships.role, "ADMIN"),
            eq(memberships.status, "active"),
            eq(users.status, "active"),
          ),
        );
      expect(admins?.value).toBeGreaterThanOrEqual(1);
    }
  });

  it("covers every role and membership status", async () => {
    const rows = await t.db.select({ role: memberships.role, status: memberships.status }).from(memberships);
    expect(new Set(rows.map((row) => row.role))).toEqual(new Set(["ADMIN", "MANAGER", "MEMBER"]));
    expect(new Set(rows.map((row) => row.status))).toEqual(new Set(["pending", "active", "inactive"]));
  });
});
