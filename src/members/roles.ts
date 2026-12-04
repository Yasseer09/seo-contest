import { asc, eq } from "drizzle-orm";
import type { Database } from "@/db/client";
import { ROLE_NAMES, rolePermissions, roles, type PermissionName, type RoleName } from "@/db/schema";

/** Spanish labels for the permission catalogue, for the UI. */
export const PERMISSION_DESCRIPTIONS: Record<PermissionName, string> = {
  "members.read": "Ver el directorio de miembros",
  "members.create": "Añadir miembros",
  "members.update": "Aprobar solicitudes y reactivar miembros",
  "members.delete": "Dar de baja o eliminar miembros",
  "roles.assign": "Cambiar roles",
  "club.manage": "Gestionar el club y ver su actividad",
};

export interface RolePermissions {
  role: RoleName;
  description: string;
  permissions: PermissionName[];
}

/** Roles with their permissions, read from the database (ADMIN, MANAGER, MEMBER). */
export async function getRoleMatrix(db: Database): Promise<RolePermissions[]> {
  const rows = await db
    .select({ role: roles.name, description: roles.description, permission: rolePermissions.permission })
    .from(roles)
    .leftJoin(rolePermissions, eq(rolePermissions.role, roles.name))
    .orderBy(asc(roles.name), asc(rolePermissions.permission));

  const byRole = new Map<string, RolePermissions>();
  for (const row of rows) {
    const entry = byRole.get(row.role) ?? {
      role: row.role as RoleName,
      description: row.description,
      permissions: [],
    };
    if (row.permission) entry.permissions.push(row.permission as PermissionName);
    byRole.set(row.role, entry);
  }
  return ROLE_NAMES.flatMap((role) => byRole.get(role) ?? []);
}
