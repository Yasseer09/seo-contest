import "server-only";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { and, eq, inArray, isNull } from "drizzle-orm";
import type { Database } from "@/db/client";
import { accounts, users } from "@/db/schema";
import { SEED_USERS, seedDemoData } from "@/db/seed";
import { getDatabase } from "./db";
import { DEMO_PASSWORD, isDemoMode } from "./demo";

/** Runs once per server start: applies migrations, then loads demo data when DEMO_MODE is on. */
export async function bootstrapDatabase(): Promise<void> {
  const handle = await getDatabase();
  await handle.migrate();
  if (!isDemoMode()) return;
  await seedDemoData(handle.db);
  await ensureDemoCredentials(handle.db);
}

/** Gives every seeded user a password login, skipping users that already have one. */
async function ensureDemoCredentials(db: Database): Promise<void> {
  const withoutLogin = await db
    .select({ id: users.id })
    .from(users)
    .leftJoin(accounts, and(eq(accounts.userId, users.id), eq(accounts.providerId, "credential")))
    .where(and(inArray(users.email, SEED_USERS.map((user) => user.email)), isNull(accounts.id)));
  if (withoutLogin.length === 0) return;

  const rows = await Promise.all(
    withoutLogin.map(async ({ id }) => ({
      id: randomUUID(),
      accountId: id,
      providerId: "credential",
      userId: id,
      password: await hashPassword(DEMO_PASSWORD),
    })),
  );
  await db.insert(accounts).values(rows);
}
