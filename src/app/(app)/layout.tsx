import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { Topbar } from "@/components/topbar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { loadMyClubs } from "@/lib/club-data";
import { requireSession } from "@/lib/session";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const { user } = await requireSession();
  const [clubs, store] = await Promise.all([loadMyClubs(user.id), cookies()]);
  const defaultOpen = store.get("sidebar_state")?.value !== "false";

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <a
        href="#contenido"
        className="sr-only z-50 bg-background px-3 py-2 focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        Saltar al contenido
      </a>
      <AppSidebar user={{ name: user.name, email: user.email }} clubs={clubs} />
      <SidebarInset className="min-w-0 md:peer-data-[variant=inset]:border md:peer-data-[variant=inset]:shadow-none">
        <Topbar clubs={clubs} />
        <div id="contenido" className="flex-1 px-4 py-6 md:px-8 md:py-8">
          <div className="mx-auto w-full max-w-[90rem]">{children}</div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
