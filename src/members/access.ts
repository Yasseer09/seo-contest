import { and, asc, eq } from "drizzle-orm";
import type { Database } from "@/db/client";
import { memberships, rolePermissions, users, type PermissionName } from "@/db/schema";
import { AccessDeniedError } from "./errors";
import { idSchema, parseInput, permissionSchema } from "./validation";

/**
 * Effective permissions of `actorId` in `clubId`, read from the database.
 * An inactive account, or a missing, pending or inactive membership, yields none.
 */
export async function getPermissions(db: Database, actorId: string, clubId: string): Promise<PermissionName[]> {
  const actor = parseInput(idSchema, actorId);
  const club = parseInput(idSchema, clubId);

  const rows = await db
    .select({ permission: rolePermissions.permission })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .innerJoin(rolePermissions, eq(rolePermissions.role, memberships.role))
    .where(
      and(
        eq(memberships.userId, actor),
        eq(memberships.clubId, club),
        eq(memberships.status, "active"),
        eq(users.status, "active"),
      ),
    )
    .orderBy(asc(rolePermissions.permission));

  return rows.map((row) => row.permission as PermissionName);
}

export async function hasPermission(
  db: Database,
  actorId: string,
  clubId: string,
  permission: PermissionName,
): Promise<boolean> {
  const wanted = parseInput(permissionSchema, permission);
  const granted = await getPermissions(db, actorId, clubId);
  return granted.includes(wanted);
}

/** Throws AccessDeniedError unless the actor holds `permission` in the club. */
export async function requirePermission(
  db: Database,
  actorId: string,
  clubId: string,
  permission: PermissionName,
): Promise<PermissionName[]> {
  const granted = await getPermissions(db, actorId, clubId);
  if (!granted.includes(permission)) {
    throw new AccessDeniedError(`Missing permission ${permission} in this club`, { permission });
  }
  return granted;
}
