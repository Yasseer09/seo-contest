import type { MembershipStatus, PermissionName, RoleName } from "@/members";

export const ROLE_ORDER: readonly RoleName[] = ["ADMIN", "MANAGER", "MEMBER"];

export const ROLE_SUMMARIES: Record<RoleName, string> = {
  ADMIN: "Dirige el club: miembros, roles y ajustes",
  MANAGER: "Añade miembros y aprueba solicitudes",
  MEMBER: "Consulta el directorio del club",
};

export const STATUS_LABELS: Record<MembershipStatus, string> = {
  active: "Activo",
  pending: "Pendiente",
  inactive: "Inactivo",
};

export const PERMISSION_ORDER: readonly PermissionName[] = [
  "members.read",
  "members.create",
  "members.update",
  "members.delete",
  "roles.assign",
  "club.manage",
];

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")).toUpperCase();
}
