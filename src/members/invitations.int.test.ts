import { count, eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { invitations, users } from "@/db/schema";
import { createTestDatabase, type TestDatabase } from "@/test/database";
import {
  acceptInvitation,
  AccessDeniedError,
  ConflictError,
  createUser,
  getInvitationPreview,
  hasOpenInvitation,
  INVITATION_TTL_MS,
  inviteToClub,
  listAuditLog,
  listMembers,
  NotFoundError,
} from "./index";

let t: TestDatabase;

beforeEach(async () => {
  t = await createTestDatabase();
});

afterEach(async () => {
  await t.close();
});

async function signUp(email: string, { verified }: { verified: boolean }) {
  const user = await createUser(t.db, { name: "Nora Vidal", email });
  if (verified) await t.db.update(users).set({ emailVerified: true }).where(eq(users.id, user.id));
  return user;
}

async function openInvitationRows() {
  const [row] = await t.db.select({ value: count() }).from(invitations);
  return row?.value ?? 0;
}

describe("inviting someone without an account", () => {
  it("stores one MEMBER invitation for the normalized email and only the token hash", async () => {
    const { userIds: u, clubIds: c } = t.seed;
    const invitation = await inviteToClub(t.db, u.lucia, c.robotica, "  Nora.Vidal@Example.com ");

    expect(invitation.email).toBe("nora.vidal@example.com");
    expect(invitation.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const [row] = await t.db.select().from(invitations);
    expect(row).toMatchObject({ clubId: c.robotica, email: "nora.vidal@example.com", role: "MEMBER", acceptedAt: null });
    expect(row?.tokenHash).not.toContain(invitation.token);
  });

  it("keeps a single invitation when invite is pressed twice, and only the newest link works", async () => {
    const { userIds: u, clubIds: c } = t.seed;
    const first = await inviteToClub(t.db, u.lucia, c.robotica, "nora.vidal@example.com");
    const second = await inviteToClub(t.db, u.lucia, c.robotica, "nora.vidal@example.com");

    expect(await openInvitationRows()).toBe(1);
    expect(second.id).toBe(first.id);
    expect(await getInvitationPreview(t.db, first.token)).toBeNull();
    expect(await getInvitationPreview(t.db, second.token)).toMatchObject({ state: "open", email: "nora.vidal@example.com" });
  });

  it("needs members.create in that club: a MANAGER may invite, a MEMBER may not", async () => {
    const { userIds: u, clubIds: c } = t.seed;
    await expect(inviteToClub(t.db, u.javier, c.robotica, "nora.vidal@example.com")).resolves.toMatchObject({
      email: "nora.vidal@example.com",
    });
    await expect(inviteToClub(t.db, u.pablo, c.robotica, "otra@example.com")).rejects.toBeInstanceOf(AccessDeniedError);
    await expect(inviteToClub(t.db, u.lucia, c.ciberseguridad, "otra@example.com")).rejects.toBeInstanceOf(
      AccessDeniedError,
    );
  });

  it("refuses emails that already have an account, so they are added instead", async () => {
    const { userIds: u, clubIds: c } = t.seed;
    const attempt = inviteToClub(t.db, u.lucia, c.robotica, "Diego.Fernandez@sea.example");
    await expect(attempt).rejects.toBeInstanceOf(ConflictError);
    await expect(attempt).rejects.toMatchObject({ details: { reason: "ACCOUNT_EXISTS" } });
  });
});

describe("accepting an invitation", () => {
  it("creates an active MEMBER membership and consumes the invitation", async () => {
    const { userIds: u, clubIds: c } = t.seed;
    const { token } = await inviteToClub(t.db, u.lucia, c.robotica, "nora.vidal@example.com");
    const nora = await signUp("nora.vidal@example.com", { verified: true });

    const result = await acceptInvitation(t.db, nora.id, token);

    expect(result.club.slug).toBe("robotica");
    expect(result.member).toMatchObject({ userId: nora.id, role: "MEMBER", status: "active" });
    expect((await listMembers(t.db, u.lucia, c.robotica, { search: "nora" })).map((m) => m.role)).toEqual(["MEMBER"]);
    expect(await getInvitationPreview(t.db, token)).toMatchObject({ state: "accepted" });
    await expect(acceptInvitation(t.db, nora.id, token)).rejects.toMatchObject({ details: { reason: "INVITATION_USED" } });
    expect((await listAuditLog(t.db, u.lucia, c.robotica)).map((entry) => entry.action)).toEqual([
      "invitation.accepted",
      "invitation.created",
    ]);
  });

  it("refuses an account with another email, even a verified one", async () => {
    const { userIds: u, clubIds: c } = t.seed;
    const { token } = await inviteToClub(t.db, u.lucia, c.robotica, "nora.vidal@example.com");
    const other = await signUp("otra.persona@example.com", { verified: true });

    const attempt = acceptInvitation(t.db, other.id, token);
    await expect(attempt).rejects.toBeInstanceOf(AccessDeniedError);
    await expect(attempt).rejects.toMatchObject({ details: { reason: "EMAIL_MISMATCH" } });
    await expect(acceptInvitation(t.db, u.diego, token)).rejects.toBeInstanceOf(AccessDeniedError);
    expect(await getInvitationPreview(t.db, token)).toMatchObject({ state: "open" });
  });

  it("refuses the invited email until it is verified", async () => {
    const { userIds: u, clubIds: c } = t.seed;
    const { token } = await inviteToClub(t.db, u.lucia, c.robotica, "nora.vidal@example.com");
    const nora = await signUp("nora.vidal@example.com", { verified: false });

    await expect(acceptInvitation(t.db, nora.id, token)).rejects.toMatchObject({
      details: { reason: "EMAIL_NOT_VERIFIED" },
    });
  });

  it("refuses expired links and unknown tokens", async () => {
    const { userIds: u, clubIds: c } = t.seed;
    const issuedAt = new Date(Date.now() - INVITATION_TTL_MS - 60_000);
    const { token } = await inviteToClub(t.db, u.lucia, c.robotica, "nora.vidal@example.com", { now: issuedAt });
    const nora = await signUp("nora.vidal@example.com", { verified: true });

    expect(await getInvitationPreview(t.db, token)).toMatchObject({ state: "expired" });
    const attempt = acceptInvitation(t.db, nora.id, token);
    await expect(attempt).rejects.toBeInstanceOf(NotFoundError);
    await expect(attempt).rejects.toMatchObject({ details: { reason: "INVITATION_EXPIRED" } });
    await expect(acceptInvitation(t.db, nora.id, "x".repeat(43))).rejects.toBeInstanceOf(NotFoundError);
  });

  it("lets only one of two simultaneous acceptances through", async () => {
    const { userIds: u, clubIds: c } = t.seed;
    const { token } = await inviteToClub(t.db, u.lucia, c.robotica, "nora.vidal@example.com");
    const nora = await signUp("nora.vidal@example.com", { verified: true });

    const results = await Promise.allSettled([
      acceptInvitation(t.db, nora.id, token),
      acceptInvitation(t.db, nora.id, token),
    ]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect((await listMembers(t.db, u.lucia, c.robotica, { search: "nora" })).length).toBe(1);
  });
});

describe("sign-up gate", () => {
  it("allows sign-up only while the email has an open invitation", async () => {
    const { userIds: u, clubIds: c } = t.seed;
    expect(await hasOpenInvitation(t.db, "nora.vidal@example.com")).toBe(false);

    const { token } = await inviteToClub(t.db, u.lucia, c.robotica, "nora.vidal@example.com");
    expect(await hasOpenInvitation(t.db, " NORA.VIDAL@example.com")).toBe(true);
    expect(await hasOpenInvitation(t.db, "nora.vidal@example.com", { now: new Date(Date.now() + INVITATION_TTL_MS + 1) })).toBe(
      false,
    );

    const nora = await signUp("nora.vidal@example.com", { verified: true });
    await acceptInvitation(t.db, nora.id, token);
    expect(await hasOpenInvitation(t.db, "nora.vidal@example.com")).toBe(false);
  });
});
