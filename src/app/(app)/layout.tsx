import type { ReactNode } from "react";
import { AppHeader } from "@/components/app-header";
import { loadMyClubs } from "@/lib/club-data";
import { requireSession } from "@/lib/session";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const { user } = await requireSession();
  const clubs = await loadMyClubs(user.id);

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#contenido"
        className="sr-only z-50 bg-background px-3 py-2 focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        Saltar al contenido
      </a>
      <AppHeader user={{ name: user.name, email: user.email }} clubs={clubs} />
      <main id="contenido" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {children}
      </main>
    </div>
  );
}
