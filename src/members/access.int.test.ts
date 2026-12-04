import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { accounts } from "@/db/schema";
import { createTestDatabase, type TestDatabase } from "@/test/database";
import { getPermissions, hasPermission, listMembers } from "./index";
import { AccessDeniedError, InvalidInputError } from "./errors";

let t: TestDatabase;

beforeEach(async () => {
  t = await createTestDatabase();
});

afterEach(async () => {
  await t.close();
});

const ADMIN_PERMISSIONS = [
  "club.manage",
  "members.create",
  "members.delete",
  "members.read",
  "members.update",
  "roles.assign",
];

describe("getPermissions", () => {
  it("returns every ADMIN permission for the Robótica admin", async () => {
    const { userIds, clubIds } = t.seed;
    expect(await getPermissions(t.db, userIds.lucia, clubIds.robotica)).toEqual(ADMIN_PERMISSIONS);
  });

  it("returns only members.read for the same person in Ciberseguridad, where she is a MEMBER", async () => {
    const { userIds, clubIds } = t.seed;
    expect(await getPermissions(t.db, userIds.lucia, clubIds.ciberseguridad)).toEqual(["members.read"]);
  });

  it("returns the MANAGER permissions for a manager", async () => {
    const { userIds, clubIds } = t.seed;
    expect(await getPermissions(t.db, userIds.javier, clubIds.robotica)).toEqual([
      "members.create",
      "members.read",
      "members.update",
    ]);
  });

  it("grants zero permissions without a membership in that club", async () => {
    const { userIds, clubIds } = t.seed;
    expect(await getPermissions(t.db, userIds.lucia, clubIds["inteligencia-artificial"])).toEqual([]);
  });

  it("grants zero permissions to an inactive account with an active membership", async () => {
    const { userIds, clubIds } = t.seed;
    expect(await getPermissions(t.db, userIds.hugo, clubIds.robotica)).toEqual([]);
  });

  it("grants zero permissions for pending and inactive memberships", async () => {
    const { userIds, clubIds } = t.seed;
    expect(await getPermissions(t.db, userIds.carmen, clubIds.ciberseguridad)).toEqual([]);
    expect(await getPermissions(t.db, userIds.elena, clubIds.robotica)).toEqual([]);
  });

  it("grants zero permissions for unknown actors or clubs", async () => {
    const { userIds, clubIds } = t.seed;
    expect(await getPermissions(t.db, randomUUID(), clubIds.robotica)).toEqual([]);
    expect(await getPermissions(t.db, userIds.lucia, randomUUID())).toEqual([]);
  });

  it("rejects blank identifiers as invalid input", async () => {
    await expect(getPermissions(t.db, "", t.seed.clubIds.robotica)).rejects.toBeInstanceOf(InvalidInputError);
  });
});

describe("hasPermission", () => {
  it("answers from the actor's role in the requested club", async () => {
    const { userIds, clubIds } = t.seed;
    expect(await hasPermission(t.db, userIds.lucia, clubIds.robotica, "roles.assign")).toBe(true);
    expect(await hasPermission(t.db, userIds.lucia, clubIds.ciberseguridad, "roles.assign")).toBe(false);
    expect(await hasPermission(t.db, userIds.lucia, clubIds.ciberseguridad, "members.read")).toBe(true);
  });

  it("rejects permission names outside the catalogue", async () => {
    const { userIds, clubIds } = t.seed;
    await expect(hasPermission(t.db, userIds.lucia, clubIds.robotica, "members.destroy" as never)).rejects.toBeInstanceOf(
      InvalidInputError,
    );
  });
});

describe("listMembers", () => {
  it("lists the requested club's members with userId, name, email, role and status", async () => {
    const { userIds, clubIds } = t.seed;
    const members = await listMembers(t.db, userIds.lucia, clubIds.robotica);

    expect(members.map((member) => member.name)).toEqual([
      "Andrés Romero",
      "Elena Navarro",
      "Hugo Castillo",
      "Javier Ruiz",
      "Lucía Martín",
      "Pablo Torres",
    ]);
    expect(members.find((member) => member.userId === userIds.pablo)).toEqual({
      userId: userIds.pablo,
      name: "Pablo Torres",
      email: "pablo.torres@sea.example",
      image: "/avatars/pablo.svg",
      role: "MEMBER",
      status: "active",
    });
  });

  it("never exposes password hashes or credentials", async () => {
    const { userIds, clubIds } = t.seed;
    await t.db.insert(accounts).values({
      id: randomUUID(),
      accountId: userIds.pablo,
      providerId: "credential",
      userId: userIds.pablo,
      password: "scrypt$not-a-real-hash",
    });

    const members = await listMembers(t.db, userIds.lucia, clubIds.robotica);

    for (const member of members) {
      expect(Object.keys(member).sort()).toEqual(["email", "image", "name", "role", "status", "userId"]);
    }
    expect(JSON.stringify(members)).not.toContain("scrypt");
  });

  it("filters by role and by status", async () => {
    const { userIds, clubIds } = t.seed;
    const admins = await listMembers(t.db, userIds.lucia, clubIds.robotica, { role: "ADMIN" });
    expect(admins.map((member) => member.userId).sort()).toEqual([userIds.andres, userIds.lucia].sort());

    const inactive = await listMembers(t.db, userIds.lucia, clubIds.robotica, { status: "inactive" });
    expect(inactive.map((member) => member.userId)).toEqual([userIds.elena]);
  });

  it("searches by name or email, ignoring case", async () => {
    const { userIds, clubIds } = t.seed;
    const byName = await listMembers(t.db, userIds.lucia, clubIds.robotica, { search: "TORRES" });
    expect(byName.map((member) => member.userId)).toEqual([userIds.pablo]);

    const byEmail = await listMembers(t.db, userIds.lucia, clubIds.robotica, { search: "javier.ruiz@" });
    expect(byEmail.map((member) => member.userId)).toEqual([userIds.javier]);
  });

  it("treats LIKE wildcards in the search text literally", async () => {
    const { userIds, clubIds } = t.seed;
    expect(await listMembers(t.db, userIds.lucia, clubIds.robotica, { search: "%" })).toEqual([]);
    expect(await listMembers(t.db, userIds.lucia, clubIds.robotica, { search: "_" })).toEqual([]);
  });

  it("lets a MEMBER read the directory of their club", async () => {
    const { userIds, clubIds } = t.seed;
    const members = await listMembers(t.db, userIds.lucia, clubIds.ciberseguridad);
    expect(members).toHaveLength(5);
  });

  it("denies actors without members.read in the requested club", async () => {
    const { userIds, clubIds } = t.seed;
    await expect(listMembers(t.db, userIds.diego, clubIds.robotica)).rejects.toBeInstanceOf(AccessDeniedError);
    await expect(listMembers(t.db, userIds.hugo, clubIds.robotica)).rejects.toBeInstanceOf(AccessDeniedError);
    await expect(listMembers(t.db, userIds.carmen, clubIds.ciberseguridad)).rejects.toBeInstanceOf(AccessDeniedError);
  });

  it("rejects unknown filter values as invalid input", async () => {
    const { userIds, clubIds } = t.seed;
    await expect(
      listMembers(t.db, userIds.lucia, clubIds.robotica, { role: "OWNER" as never }),
    ).rejects.toBeInstanceOf(InvalidInputError);
  });
});
