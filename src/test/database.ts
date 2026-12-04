import { sql } from "drizzle-orm";
import { openDatabase, type DatabaseHandle } from "@/db/client";
import { seedDemoData, type SeedResult } from "@/db/seed";

export interface TestDatabase extends DatabaseHandle {
  seed: SeedResult;
}

/**
 * A migrated and seeded database for one test. Uses an in-memory PGlite by default;
 * set TEST_DATABASE_URL to run the same tests against a real PostgreSQL server.
 */
export async function createTestDatabase(): Promise<TestDatabase> {
  const url = process.env.TEST_DATABASE_URL;
  const handle = await openDatabase(url ? { url } : { pgliteDataDir: "memory://" });
  if (url) {
    await handle.db.execute(sql`drop schema if exists drizzle cascade`);
    await handle.db.execute(sql`drop schema if exists public cascade`);
    await handle.db.execute(sql`create schema public`);
  }
  await handle.migrate();
  const seed = await seedDemoData(handle.db);
  return { ...handle, seed };
}
