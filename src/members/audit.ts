import { desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Database } from "@/db/client";
import { auditLog, users } from "@/db/schema";
import { requirePermission } from "./access";
import { idSchema, parseInput } from "./validation";

export interface AuditEntry {
  id: number;
  action: string;
  actorId: string | null;
  actorName: string | null;
  targetUserId: string | null;
  targetName: string | null;
  details: Record<string, unknown>;
  createdAt: Date;
}

const actor = alias(users, "actor");
const target = alias(users, "target");

/** The club's change history, newest first. Needs club.manage. */
export async function listAuditLog(db: Database, actorId: string, clubId: string, limit = 100): Promise<AuditEntry[]> {
  const club = parseInput(idSchema, clubId);
  await requirePermission(db, actorId, club, "club.manage");
  return db
    .select({
      id: auditLog.id,
      action: auditLog.action,
      actorId: auditLog.actorId,
      actorName: actor.name,
      targetUserId: auditLog.targetUserId,
      targetName: target.name,
      details: auditLog.details,
      createdAt: auditLog.createdAt,
    })
    .from(auditLog)
    .leftJoin(actor, eq(actor.id, auditLog.actorId))
    .leftJoin(target, eq(target.id, auditLog.targetUserId))
    .where(eq(auditLog.clubId, club))
    .orderBy(desc(auditLog.createdAt), desc(auditLog.id))
    .limit(Math.min(Math.max(limit, 1), 500));
}
