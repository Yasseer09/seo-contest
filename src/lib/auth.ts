import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { eq } from "drizzle-orm";
import type { Database } from "@/db/client";
import { accounts, sessions, users, verifications } from "@/db/schema";
import { getDb } from "./db";

/** Error code returned when a deactivated account tries to sign in. */
export const ACCOUNT_INACTIVE = "ACCOUNT_INACTIVE";

function createAuth(db: Database) {
  return betterAuth({
    appName: "SEA · Miembros y roles",
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL: process.env.BETTER_AUTH_URL,
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: { user: users, session: sessions, account: accounts, verification: verifications },
    }),
    // No public registration: accounts come from the seed or from an administrator.
    emailAndPassword: { enabled: true, disableSignUp: true },
    databaseHooks: {
      session: {
        create: {
          // A correct password is not enough: deactivated accounts never get a session.
          before: async (session) => {
            const [user] = await db
              .select({ status: users.status })
              .from(users)
              .where(eq(users.id, session.userId))
              .limit(1);
            if (user?.status !== "active") {
              throw new APIError("FORBIDDEN", { code: ACCOUNT_INACTIVE, message: ACCOUNT_INACTIVE });
            }
          },
        },
      },
    },
    plugins: [nextCookies()],
  });
}

export type Auth = ReturnType<typeof createAuth>;

const store = globalThis as typeof globalThis & { __seaAuth?: Promise<Auth> };

export function getAuth(): Promise<Auth> {
  store.__seaAuth ??= getDb().then(createAuth);
  return store.__seaAuth;
}
