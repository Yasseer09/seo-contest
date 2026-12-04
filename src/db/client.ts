import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzleNodePg } from "drizzle-orm/node-postgres";
import { migrate as migrateNodePg } from "drizzle-orm/node-postgres/migrator";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import pg from "pg";
import * as schema from "./schema";

export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

export interface DatabaseHandle {
  readonly db: Database;
  readonly driver: "pglite" | "postgres";
  migrate(): Promise<void>;
  close(): Promise<void>;
}

export interface OpenDatabaseOptions {
  /** Postgres connection string. When absent, an embedded PGlite database is used. */
  url?: string;
  /** PGlite storage: a directory path, or "memory://" for a throwaway database. */
  pgliteDataDir?: string;
  /** Require TLS with certificate verification (RDS). */
  ssl?: boolean;
  migrationsFolder?: string;
}

const DEFAULT_MIGRATIONS_FOLDER = path.resolve(process.cwd(), "src/db/migrations");

/** Reads `DATABASE_URL`, or builds one from the `DB_*` parts that ECS injects. */
export function databaseUrlFromEnv(env: NodeJS.ProcessEnv = process.env): string | undefined {
  if (env.DATABASE_URL) return env.DATABASE_URL;
  if (!env.DB_HOST) return undefined;
  const user = encodeURIComponent(env.DB_USER ?? "");
  const password = encodeURIComponent(env.DB_PASSWORD ?? "");
  const port = env.DB_PORT ?? "5432";
  const name = env.DB_NAME ?? "postgres";
  return `postgres://${user}:${password}@${env.DB_HOST}:${port}/${name}`;
}

export async function openDatabase(options: OpenDatabaseOptions = {}): Promise<DatabaseHandle> {
  const migrationsFolder = options.migrationsFolder ?? process.env.MIGRATIONS_DIR ?? DEFAULT_MIGRATIONS_FOLDER;

  if (options.url) {
    const pool = new pg.Pool({
      connectionString: options.url,
      ssl: options.ssl ? { rejectUnauthorized: true } : undefined,
      max: 10,
    });
    const db = drizzleNodePg({ client: pool, schema });
    return {
      db,
      driver: "postgres",
      migrate: () => migrateNodePg(db, { migrationsFolder }),
      close: () => pool.end(),
    };
  }

  const client = new PGlite(options.pgliteDataDir ?? "memory://");
  const db = drizzlePglite({ client, schema });
  return {
    db,
    driver: "pglite",
    migrate: () => migratePglite(db, { migrationsFolder }),
    close: () => client.close(),
  };
}

/** Opens the database configured by the environment (Postgres if set, else ./.pglite). */
export function openDatabaseFromEnv(env: NodeJS.ProcessEnv = process.env): Promise<DatabaseHandle> {
  return openDatabase({
    url: databaseUrlFromEnv(env),
    ssl: env.DB_SSL === "true",
    pgliteDataDir: env.PGLITE_DATA_DIR ?? path.resolve(process.cwd(), ".pglite"),
  });
}
