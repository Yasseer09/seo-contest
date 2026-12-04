import { rm } from "node:fs/promises";
import path from "node:path";
import { count } from "drizzle-orm";
import { databaseUrlFromEnv, openDatabaseFromEnv } from "./client";
import { clubs, memberships, users } from "./schema";
import { seedDemoData } from "./seed";

const USAGE = "usage: tsx src/db/cli.ts <migrate|seed|reset>";

async function main(command: string | undefined): Promise<void> {
  if (command === "reset") {
    if (databaseUrlFromEnv()) {
      throw new Error("reset only deletes the local PGlite directory; it never touches a Postgres server");
    }
    const dataDir = process.env.PGLITE_DATA_DIR ?? path.resolve(process.cwd(), ".pglite");
    await rm(dataDir, { recursive: true, force: true });
    console.log(`removed ${dataDir}`);
    return;
  }
  if (command !== "migrate" && command !== "seed") throw new Error(USAGE);

  const handle = await openDatabaseFromEnv();
  try {
    await handle.migrate();
    console.log(`migrations applied (${handle.driver})`);
    if (command === "seed") {
      await seedDemoData(handle.db);
      const [userCount] = await handle.db.select({ value: count() }).from(users);
      const [clubCount] = await handle.db.select({ value: count() }).from(clubs);
      const [membershipCount] = await handle.db.select({ value: count() }).from(memberships);
      console.log(
        `seed applied: ${clubCount?.value} clubs, ${userCount?.value} users, ${membershipCount?.value} memberships`,
      );
    }
  } finally {
    await handle.close();
  }
}

main(process.argv[2]).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
