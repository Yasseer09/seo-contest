import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { LoginScreen } from "@/components/auth/login-screen";
import { ThemeToggle } from "@/components/theme-toggle";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage() {
  // Rendered per request: the session is a runtime fact, never a build-time one.
  await connection();
  if (await getSession()) redirect("/clubs");

  return (
    <div className="flex min-h-dvh flex-col bg-muted/70 dark:bg-[#080b0f]">
      <header className="flex h-14 items-center justify-end px-4 sm:px-6">
        <ThemeToggle />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 pb-14 sm:px-6">
        <LoginScreen />
      </main>
    </div>
  );
}
