import "server-only";
import { openDatabaseFromEnv, type Database, type DatabaseHandle } from "@/db/client";

// One handle per server process. Cached on globalThis because the instrumentation
// bundle, the route bundles and dev hot reloads each get their own module instances.
const store = globalThis as typeof globalThis & { __seaDatabase?: Promise<DatabaseHandle> };

export function getDatabase(): Promise<DatabaseHandle> {
  store.__seaDatabase ??= openDatabaseFromEnv();
  return store.__seaDatabase;
}

export async function getDb(): Promise<Database> {
  return (await getDatabase()).db;
}
