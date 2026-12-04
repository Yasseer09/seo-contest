import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { LoginForm } from "@/components/auth/login-form";
import { BrandMark } from "@/components/wordmark";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Iniciar sesión" };

export default async function LoginPage() {
  // Rendered per request: the session is a runtime fact, never a build-time one.
  await connection();
  if (await getSession()) redirect("/clubs");

  return (
    // The same ink frame and paper sheet as the app shell, at the size of one form.
    <div className="flex min-h-dvh flex-col bg-sidebar px-4 py-8 text-sidebar-foreground">
      <main className="m-auto flex w-full max-w-[25rem] flex-col gap-6">
        <BrandMark />
        <section
          aria-labelledby="login-heading"
          className="flex flex-col gap-6 rounded-2xl bg-card p-6 text-card-foreground ring-1 ring-sidebar-border sm:p-8"
        >
          <div className="flex flex-col gap-1.5">
            <h1 id="login-heading" className="text-xl">
              Inicia sesión
            </h1>
            <p className="text-sm text-muted-foreground">Usa el email y la contraseña de tu cuenta SEA.</p>
          </div>
          <LoginForm />
        </section>
        <p className="text-center text-xs text-sidebar-muted">Spanish Entrepreneurship Association</p>
      </main>
    </div>
  );
}
