import type { MemberSummary, PermissionName } from "@/members";

export type MemberAction = "approve" | "reject" | "reactivate" | "deactivate" | "delete";

export interface MemberControls {
  /** The viewer may change this person's role (roles.assign). */
  changeRole: boolean;
  /** Row actions the viewer may run on this person, in display order. */
  actions: MemberAction[];
}

type Row = Pick<MemberSummary, "role" | "status">;

/**
 * Which directory controls to show for one row, from the viewer's effective permissions in
 * the club. Showing or hiding is UX only: every action checks the same rules on the server.
 */
export function memberControls(member: Row, permissions: readonly PermissionName[]): MemberControls {
  const can = (permission: PermissionName) => permissions.includes(permission);
  // Approving or reactivating someone above MEMBER also needs roles.assign, as on the server.
  const changeStatus = can("members.update") && (member.role === "MEMBER" || can("roles.assign"));
  const remove = can("members.delete");

  const actions: MemberAction[] = [];
  if (member.status === "pending") {
    if (changeStatus) actions.push("approve");
    if (remove) actions.push("reject");
  } else {
    if (member.status === "inactive" && changeStatus) actions.push("reactivate");
    if (member.status === "active" && remove) actions.push("deactivate");
    if (remove) actions.push("delete");
  }
  return { changeRole: can("roles.assign"), actions };
}

export interface DirectoryControls {
  canAdd: boolean;
  changeRoles: boolean;
  /** False when no row has an action, so the table drops the column. */
  actionsColumn: boolean;
}

export function directoryControls(rows: readonly Row[], permissions: readonly PermissionName[]): DirectoryControls {
  return {
    canAdd: permissions.includes("members.create"),
    changeRoles: permissions.includes("roles.assign"),
    actionsColumn: rows.some((row) => memberControls(row, permissions).actions.length > 0),
  };
}
