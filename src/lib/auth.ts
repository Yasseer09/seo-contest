import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { eq } from "drizzle-orm";
import type { Database } from "@/db/client";
import { accounts, sessions, users, verifications } from "@/db/schema";
import { hasOpenInvitation } from "@/members";
import { getDb } from "./db";
import { sendEmail } from "./mailer";

/** Error code returned when a deactivated account tries to sign in. */
export const ACCOUNT_INACTIVE = "ACCOUNT_INACTIVE";

/** Error code returned when someone signs up without an open club invitation for that email. */
export const INVITATION_REQUIRED = "INVITATION_REQUIRED";

function createAuth(db: Database) {
  return betterAuth({
    appName: "SEA · Miembros y roles",
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL: process.env.BETTER_AUTH_URL,
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: { user: users, session: sessions, account: accounts, verification: verifications },
    }),
    // Sign-up exists only for invited emails: the user.create hook below refuses everyone else.
    emailAndPassword: { enabled: true },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      expiresIn: 60 * 60 * 24,
      sendVerificationEmail: async ({ user, url }) => {
        await sendEmail({
          to: user.email,
          subject: "Verifica tu email para entrar en SEA",
          text: `Hola, ${user.name}. Abre este enlace para verificar tu email y aceptar tu invitación:\n${url}\n\nCaduca en 24 horas.`,
        });
      },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            if (!(await hasOpenInvitation(db, user.email))) {
              throw new APIError("FORBIDDEN", { code: INVITATION_REQUIRED, message: INVITATION_REQUIRED });
            }
          },
        },
      },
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
