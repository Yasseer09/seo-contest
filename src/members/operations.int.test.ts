import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { users } from "@/db/schema";
import { createTestDatabase, type TestDatabase } from "@/test/database";
import {
  AccessDeniedError,
  addMember,
  approveMembership,
  assignRole,
  ConflictError,
  createClub,
  createUser,
  getClub,
  getPermissions,
  getUser,
  InvalidInputError,
  listAuditLog,
  listMembers,
  listMyClubs,
  NotFoundError,
  reactivateMember,
  removeMember,
  requestMembership,
  updateUser,
} from "./index";

let t: TestDatabase;

beforeEach(async () => {
  t = await createTestDatabase();
});

afterEach(async () => {
  await t.close();
});

async function membershipOf(userId: string, clubId: string) {
  const { userIds, clubIds } = t.seed;
  const reader = clubId === clubIds.ciberseguridad ? userIds.diego : clubId === clubIds.robotica ? userIds.lucia : userIds.marta;
  const members = await listMembers(t.db, reader, clubId);
  return members.find((member) => member.userId === userId);
}

describe("central journey", () => {
  it("lets one identity change a role in Robótica, denies it in Ciberseguridad and keeps the rejected role", async () => {
    const { userIds: u, clubIds: c } = t.seed;

    const promoted = await assignRole(t.db, u.lucia, c.robotica, u.pablo, "MANAGER");
    expect(promoted).toMatchObject({ userId: u.pablo, role: "MANAGER", status: "active" });

    await expect(assignRole(t.db, u.lucia, c.ciberseguridad, u.laura, "MANAGER")).rejects.toBeInstanceOf(
      AccessDeniedError,
    );
    expect((await membershipOf(u.laura, c.ciberseguridad))?.role).toBe("MEMBER");
  });
});

describe("users", () => {
  it("stores emails trimmed and lower-cased", async () => {
    const user = await createUser(t.db, { name: "Nora Vidal", email: "  Nora.Vidal@SEA.example " });
    expect(user).toEqual({ id: user.id, name: "Nora Vidal", email: "nora.vidal@sea.example", status: "active" });
  });

  it("rejects an email that only differs from an existing one in case or spaces", async () => {
    await expect(createUser(t.db, { name: "Otra Lucía", email: " LUCIA.MARTIN@sea.example" })).rejects.toBeInstanceOf(
      ConflictError,
    );
  });

  it("rejects malformed input", async () => {
    await expect(createUser(t.db, { name: "Sin Email", email: "not-an-email" })).rejects.toBeInstanceOf(
      InvalidInputError,
    );
    await expect(createUser(t.db, { name: "  ", email: "blank@sea.example" })).rejects.toBeInstanceOf(
      InvalidInputError,
    );
  });

  it("returns public fields only, to the person themselves or to someone sharing a club", async () => {
    const { userIds: u } = t.seed;
    const lucia = await getUser(t.db, u.lucia, u.lucia);
    expect(Object.keys(lucia).sort()).toEqual(["email", "id", "name", "status"]);
    expect((await getUser(t.db, u.lucia, u.pablo)).email).toBe("pablo.torres@sea.example");
    expect((await getUser(t.db, u.marta, u.pablo)).name).toBe("Pablo Torres");
    await expect(getUser(t.db, "missing-user", "missing-user")).rejects.toBeInstanceOf(NotFoundError);
  });

  it("Unrelated user cannot read a profile", async () => {
    const { userIds: u } = t.seed;
    await expect(getUser(t.db, u.diego, u.marta)).rejects.toBeInstanceOf(AccessDeniedError);
    await expect(getUser(t.db, u.diego, "missing-user")).rejects.toBeInstanceOf(AccessDeniedError);
  });

  it("lets people edit only their own global account", async () => {
    const { userIds: u } = t.seed;
    expect(await updateUser(t.db, u.pablo, u.pablo, { name: "Pablo Torres Gil" })).toMatchObject({
      name: "Pablo Torres Gil",
    });
    await expect(updateUser(t.db, u.lucia, u.pablo, { name: "Hacked" })).rejects.toBeInstanceOf(AccessDeniedError);
  });
});

describe("clubs", () => {
  it("creates a club with the actor as its first active ADMIN", async () => {
    const { userIds: u } = t.seed;
    const club = await createClub(t.db, u.pablo, { name: "Fintech", slug: "fintech" });

    expect(await getClub(t.db, club.id)).toEqual(club);
    expect(await getPermissions(t.db, u.pablo, club.id)).toContain("club.manage");
    expect(await listMembers(t.db, u.pablo, club.id)).toEqual([
      { userId: u.pablo, name: "Pablo Torres", email: "pablo.torres@sea.example", image: "/avatars/pablo.svg", role: "ADMIN", status: "active" },
    ]);
  });

  it("rejects duplicate slugs and leaves no partial club behind", async () => {
    const { userIds: u } = t.seed;
    await expect(createClub(t.db, u.pablo, { name: "Robótica 2", slug: "robotica" })).rejects.toBeInstanceOf(
      ConflictError,
    );
    expect((await listMyClubs(t.db, u.pablo)).map((club) => club.slug).sort()).toEqual([
      "inteligencia-artificial",
      "robotica",
    ]);
  });

  it("Duplicate club name conflicts, ignoring letter case", async () => {
    await expect(
      createClub(t.db, t.seed.userIds.pablo, { name: "robótica", slug: "robotica-bis" }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("does not let an inactive account create clubs", async () => {
    await expect(createClub(t.db, t.seed.userIds.hugo, { name: "Drones", slug: "drones" })).rejects.toBeInstanceOf(
      AccessDeniedError,
    );
  });

  it("lists the authenticated user's clubs with role and membership status", async () => {
    expect(await listMyClubs(t.db, t.seed.userIds.lucia)).toEqual([
      { id: t.seed.clubIds.ciberseguridad, slug: "ciberseguridad", name: "Ciberseguridad", role: "MEMBER", status: "active" },
      { id: t.seed.clubIds.robotica, slug: "robotica", name: "Robótica", role: "ADMIN", status: "active" },
    ]);
  });

  it("answers NOT_FOUND for unknown clubs", async () => {
    await expect(getClub(t.db, "missing-club")).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("adding members", () => {
  it("adds an existing user as an active MEMBER, by id or by email", async () => {
    const { userIds: u, clubIds: c } = t.seed;
    expect(await addMember(t.db, u.javier, c.robotica, { userId: u.diego })).toMatchObject({
      userId: u.diego,
      role: "MEMBER",
      status: "active",
    });
    expect(await addMember(t.db, u.javier, c.robotica, { email: " MARTA.gomez@sea.example" })).toMatchObject({
      userId: u.marta,
      role: "MEMBER",
    });
  });

  it("rejects a second membership for the same user and club", async () => {
    const { userIds: u, clubIds: c } = t.seed;
    await expect(addMember(t.db, u.lucia, c.robotica, { userId: u.pablo })).rejects.toBeInstanceOf(ConflictError);
  });

  it("requires members.create and an existing user", async () => {
    const { userIds: u, clubIds: c } = t.seed;
    await expect(addMember(t.db, u.pablo, c.robotica, { userId: u.diego })).rejects.toBeInstanceOf(AccessDeniedError);
    await expect(addMember(t.db, u.lucia, c.robotica, { userId: "missing-user" })).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});

describe("membership requests and approval", () => {
  it("records a request as a pending MEMBER membership that grants nothing", async () => {
    const { userIds: u, clubIds: c } = t.seed;
    expect(await requestMembership(t.db, u.diego, c.robotica)).toMatchObject({ role: "MEMBER", status: "pending" });
    expect(await getPermissions(t.db, u.diego, c.robotica)).toEqual([]);
  });

  it("lets a MANAGER approve a pending MEMBER", async () => {
    const { userIds: u, clubIds: c } = t.seed;
    const approved = await approveMembership(t.db, u.elena, c["inteligencia-artificial"], u.pablo);
    expect(approved).toMatchObject({ userId: u.pablo, role: "MEMBER", status: "active" });
  });

  it("stops a MANAGER from approving a pending membership that carries a higher role", async () => {
    const { userIds: u, clubIds: c } = t.seed;
    const ia = c["inteligencia-artificial"];
    await assignRole(t.db, u.marta, ia, u.pablo, "ADMIN");

    await expect(approveMembership(t.db, u.elena, ia, u.pablo)).rejects.toBeInstanceOf(AccessDeniedError);
    expect(await membershipOf(u.pablo, ia)).toMatchObject({ role: "ADMIN", status: "pending" });
  });

  it("answers CONFLICT for memberships that are not pending and NOT_FOUND outside the club", async () => {
    const { userIds: u, clubIds: c } = t.seed;
    await expect(approveMembership(t.db, u.javier, c.robotica, u.pablo)).rejects.toBeInstanceOf(ConflictError);
    await expect(approveMembership(t.db, u.javier, c.robotica, u.marta)).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("MANAGER escalation attempts", () => {
  it("cannot change roles, remove members, reactivate admins or edit other accounts", async () => {
    const { userIds: u, clubIds: c } = t.seed;

    await expect(assignRole(t.db, u.javier, c.robotica, u.pablo, "ADMIN")).rejects.toBeInstanceOf(AccessDeniedError);
    await expect(assignRole(t.db, u.javier, c.robotica, u.javier, "ADMIN")).rejects.toBeInstanceOf(AccessDeniedError);
    await expect(removeMember(t.db, u.javier, c.robotica, u.pablo, { mode: "deactivate" })).rejects.toBeInstanceOf(
      AccessDeniedError,
    );

    await removeMember(t.db, u.lucia, c.robotica, u.andres, { mode: "deactivate" });
    await expect(reactivateMember(t.db, u.javier, c.robotica, u.andres)).rejects.toBeInstanceOf(AccessDeniedError);
    await expect(updateUser(t.db, u.javier, u.pablo, { name: "Otro" })).rejects.toBeInstanceOf(AccessDeniedError);

    expect(await membershipOf(u.pablo, c.robotica)).toMatchObject({ role: "MEMBER", status: "active" });
    expect(await membershipOf(u.javier, c.robotica)).toMatchObject({ role: "MANAGER" });
  });

  it("can reactivate an inactive MEMBER", async () => {
    const { userIds: u, clubIds: c } = t.seed;
    expect(await reactivateMember(t.db, u.javier, c.robotica, u.elena)).toMatchObject({ status: "active" });
  });
});

describe("last active ADMIN protection", () => {
  it("refuses to demote, deactivate or delete the only active ADMIN", async () => {
    const { userIds: u, clubIds: c } = t.seed;
    const club = c.ciberseguridad;

    await expect(assignRole(t.db, u.diego, club, u.diego, "MEMBER")).rejects.toBeInstanceOf(ConflictError);
    await expect(removeMember(t.db, u.diego, club, u.diego, { mode: "deactivate" })).rejects.toBeInstanceOf(
      ConflictError,
    );
    await expect(removeMember(t.db, u.diego, club, u.diego, { mode: "delete" })).rejects.toBeInstanceOf(ConflictError);
    expect(await membershipOf(u.diego, club)).toMatchObject({ role: "ADMIN", status: "active" });
  });

  it("lets an ADMIN leave the role while another active ADMIN remains", async () => {
    const { userIds: u, clubIds: c } = t.seed;
    expect(await assignRole(t.db, u.lucia, c.robotica, u.lucia, "MEMBER")).toMatchObject({ role: "MEMBER" });
    await expect(assignRole(t.db, u.andres, c.robotica, u.andres, "MEMBER")).rejects.toBeInstanceOf(ConflictError);
  });

  it("does not count an ADMIN whose account is inactive", async () => {
    const { userIds: u, clubIds: c } = t.seed;
    await t.db.update(users).set({ status: "inactive" }).where(eq(users.id, u.andres));
    await expect(assignRole(t.db, u.lucia, c.robotica, u.lucia, "MEMBER")).rejects.toBeInstanceOf(ConflictError);
  });

  it("keeps one active ADMIN when both admins step down at the same time", async () => {
    const { userIds: u, clubIds: c } = t.seed;
    const results = await Promise.allSettled([
      assignRole(t.db, u.lucia, c.robotica, u.lucia, "MEMBER"),
      assignRole(t.db, u.andres, c.robotica, u.andres, "MEMBER"),
    ]);

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const [rejected] = results.filter((result) => result.status === "rejected");
    expect(rejected?.reason).toBeInstanceOf(ConflictError);
    expect(await listMembers(t.db, u.javier, c.robotica, { role: "ADMIN", status: "active" })).toHaveLength(1);
  });

  it("keeps one active ADMIN when two admins demote each other at the same time", async () => {
    const { userIds: u, clubIds: c } = t.seed;
    const results = await Promise.allSettled([
      assignRole(t.db, u.lucia, c.robotica, u.andres, "MEMBER"),
      assignRole(t.db, u.andres, c.robotica, u.lucia, "MEMBER"),
    ]);

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(await listMembers(t.db, u.javier, c.robotica, { role: "ADMIN", status: "active" })).toHaveLength(1);
  });
});

describe("removing members", () => {
  it("deactivates a membership, which then grants no permissions", async () => {
    const { userIds: u, clubIds: c } = t.seed;
    expect(await removeMember(t.db, u.lucia, c.robotica, u.javier, { mode: "deactivate" })).toMatchObject({
      status: "inactive",
    });
    expect(await getPermissions(t.db, u.javier, c.robotica)).toEqual([]);
  });

  it("deletes a membership", async () => {
    const { userIds: u, clubIds: c } = t.seed;
    await removeMember(t.db, u.lucia, c.robotica, u.pablo, { mode: "delete" });
    expect(await membershipOf(u.pablo, c.robotica)).toBeUndefined();
  });

  it("answers NOT_FOUND for someone outside the club", async () => {
    const { userIds: u, clubIds: c } = t.seed;
    await expect(removeMember(t.db, u.lucia, c.robotica, u.diego, { mode: "delete" })).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});

describe("audit log", () => {
  it("records each change in the same transaction and nothing for rejected ones", async () => {
    const { userIds: u, clubIds: c } = t.seed;
    await assignRole(t.db, u.lucia, c.robotica, u.pablo, "MANAGER");
    await expect(assignRole(t.db, u.lucia, c.ciberseguridad, u.laura, "ADMIN")).rejects.toBeInstanceOf(
      AccessDeniedError,
    );

    expect(await listAuditLog(t.db, u.lucia, c.robotica)).toEqual([
      expect.objectContaining({
        action: "role.assigned",
        actorId: u.lucia,
        targetUserId: u.pablo,
        details: { from: "MEMBER", to: "MANAGER" },
      }),
    ]);
    expect(await listAuditLog(t.db, u.diego, c.ciberseguridad)).toEqual([]);
  });

  it("is readable only with club.manage", async () => {
    const { userIds: u, clubIds: c } = t.seed;
    await expect(listAuditLog(t.db, u.javier, c.robotica)).rejects.toBeInstanceOf(AccessDeniedError);
  });
});
