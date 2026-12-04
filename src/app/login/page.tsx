import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { LoginForm, type DemoAccount } from "@/components/auth/login-form";
import { ThemeToggle } from "@/components/theme-toggle";
import { Wordmark } from "@/components/wordmark";
import { SEED_CLUBS, SEED_MEMBERSHIPS, SEED_USERS } from "@/db/seed";
import { DEMO_PASSWORD, isDemoMode } from "@/lib/demo";
import { ROLE_ORDER, ROLE_SUMMARIES } from "@/lib/labels";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Entrar" };

function demoAccounts(): DemoAccount[] {
  const clubNames = new Map<string, string>(SEED_CLUBS.map((club) => [club.slug, club.name]));
  return SEED_USERS.map((user) => ({
    name: user.name,
    email: user.email,
    canSignIn: user.status === "active",
    memberships: SEED_MEMBERSHIPS.filter((membership) => membership.user === user.key).map((membership) => ({
      club: clubNames.get(membership.club) ?? membership.club,
      role: membership.role,
      status: membership.status,
    })),
  }));
}

export default async function LoginPage() {
  // Rendered per request: DEMO_MODE and the session are runtime facts, never build-time ones.
  await connection();
  if (await getSession()) redirect("/clubs");
  const demo = isDemoMode() ? { password: DEMO_PASSWORD, accounts: demoAccounts() } : undefined;

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <Wordmark href="/login" />
        <ThemeToggle />
      </header>
      <main className="mx-auto grid w-full max-w-6xl flex-1 gap-0 px-4 pb-12 sm:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:pt-8">
        <section className="flex flex-col justify-between gap-10 bg-foreground p-6 text-background sm:p-10 lg:min-h-[34rem]">
          <div className="flex flex-col gap-4">
            <p className="font-mono text-sm text-brand-text">Módulo 3 · Plataforma SEA</p>
            <h1 className="text-4xl leading-tight sm:text-5xl">Miembros y roles</h1>
            <p className="max-w-md text-base leading-relaxed opacity-80">
              Quién está en cada club, qué rol tiene y qué puede hacer. Cada cambio queda registrado.
            </p>
          </div>
          <dl className="grid gap-px border border-background/20 bg-background/20 text-sm sm:grid-cols-3">
            {ROLE_ORDER.map((role) => (
              <div key={role} className="flex flex-col gap-1 bg-foreground p-3">
                <dt className="font-mono text-xs text-brand-text">{role}</dt>
                <dd className="leading-snug opacity-80">{ROLE_SUMMARIES[role]}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="flex flex-col gap-6 border border-t-0 bg-card p-6 sm:p-10 lg:border-t lg:border-l-0">
          <div className="flex flex-col gap-1.5">
            <h2 className="text-2xl">Entrar</h2>
            <p className="text-sm text-muted-foreground">Usa el email y la contraseña de tu cuenta SEA.</p>
          </div>
          <LoginForm demo={demo} />
        </section>
      </main>
    </div>
  );
}
