import { describe, expect, it } from "vitest";
import type { MemberSummary, PermissionName } from "@/members";
import { directoryControls, memberControls } from "./member-controls";

const ADMIN: PermissionName[] = [
  "members.read",
  "members.create",
  "members.update",
  "members.delete",
  "roles.assign",
  "club.manage",
];
const MANAGER: PermissionName[] = ["members.read", "members.create", "members.update"];
const MEMBER: PermissionName[] = ["members.read"];

function person(role: MemberSummary["role"], status: MemberSummary["status"]): Pick<MemberSummary, "role" | "status"> {
  return { role, status };
}

describe("memberControls", () => {
  it("MEMBER viewer: no role select and no row actions on any row", () => {
    for (const status of ["active", "pending", "inactive"] as const) {
      const controls = memberControls(person("MEMBER", status), MEMBER);
      expect(controls.changeRole).toBe(false);
      expect(controls.actions).toEqual([]);
    }
  });

  it("MANAGER viewer: approves a pending MEMBER request but cannot reject it", () => {
    const controls = memberControls(person("MEMBER", "pending"), MANAGER);
    expect(controls.changeRole).toBe(false);
    expect(controls.actions).toEqual(["approve"]);
  });

  it("MANAGER viewer: a pending request above MEMBER also needs roles.assign, so no action", () => {
    expect(memberControls(person("MANAGER", "pending"), MANAGER).actions).toEqual([]);
  });

  it("MANAGER viewer: reactivates an inactive MEMBER, cannot deactivate or delete anyone", () => {
    expect(memberControls(person("MEMBER", "inactive"), MANAGER).actions).toEqual(["reactivate"]);
    expect(memberControls(person("MEMBER", "active"), MANAGER).actions).toEqual([]);
  });

  it("ADMIN viewer: changes roles and gets every action that fits the row's status", () => {
    expect(memberControls(person("ADMIN", "active"), ADMIN)).toEqual({
      changeRole: true,
      actions: ["deactivate", "delete"],
    });
    expect(memberControls(person("MANAGER", "pending"), ADMIN).actions).toEqual(["approve", "reject"]);
    expect(memberControls(person("MEMBER", "inactive"), ADMIN).actions).toEqual(["reactivate", "delete"]);
  });
});

describe("directoryControls", () => {
  it("MEMBER viewer: no add button and no actions column", () => {
    const rows = [person("ADMIN", "active"), person("MEMBER", "inactive")];
    expect(directoryControls(rows, MEMBER)).toEqual({ canAdd: false, changeRoles: false, actionsColumn: false });
  });

  it("MANAGER viewer: add button, and an actions column only when some row has an action", () => {
    expect(directoryControls([person("MEMBER", "active")], MANAGER)).toEqual({
      canAdd: true,
      changeRoles: false,
      actionsColumn: false,
    });
    expect(directoryControls([person("MEMBER", "active"), person("MEMBER", "pending")], MANAGER).actionsColumn).toBe(
      true,
    );
  });

  it("ADMIN viewer: add button, role selects and the actions column", () => {
    expect(directoryControls([person("MEMBER", "active")], ADMIN)).toEqual({
      canAdd: true,
      changeRoles: true,
      actionsColumn: true,
    });
  });
});
