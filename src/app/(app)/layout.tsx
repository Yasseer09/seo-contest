import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { AppSidebar } from "@/components/shell/app-sidebar";
import { SIDEBAR_COOKIE } from "@/components/shell/sidebar-cookie";
import { Topbar } from "@/components/shell/topbar";
import { SidebarInset } from "@/components/ui/sidebar";
import { loadMyClubs, loadPermissions } from "@/lib/club-data";
import { requireSession } from "@/lib/session";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const { user } = await requireSession();
  const [clubs, store] = await Promise.all([loadMyClubs(user.id), cookies()]);
  // Read on the server so the first paint already has the pinned or rail width: no flash.
  const pinned = store.get(SIDEBAR_COOKIE)?.value !== "false";
  // Menu hints only. Every page and action checks the permission again on the server.
  const permissions = await Promise.all(clubs.map((club) => loadPermissions(user.id, club.id)));
  const sidebarClubs = clubs.map((club, index) => ({
    ...club,
    canSeeActivity: permissions[index]?.includes("club.manage") ?? false,
  }));

  return (
    <AppShell defaultPinned={pinned}>
      <a
        href="#contenido"
        className="sr-only z-50 rounded-md bg-background px-3 py-2 text-sm font-medium focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Saltar al contenido
      </a>
      <AppSidebar user={{ name: user.name, email: user.email, image: user.image ?? null }} clubs={sidebarClubs} />
      <SidebarInset className="min-w-0 md:h-[calc(100svh-1rem)] md:overflow-y-auto md:overscroll-contain md:peer-data-[variant=inset]:rounded-2xl md:peer-data-[variant=inset]:shadow-none md:peer-data-[variant=inset]:ring-1 md:peer-data-[variant=inset]:ring-sidebar-border">
        <Topbar clubs={clubs} />
        <div id="contenido" className="flex-1 px-4 pt-6 pb-10 sm:px-6 lg:px-8 lg:pt-8">
          <div className="mx-auto w-full max-w-[90rem]">{children}</div>
        </div>
      </SidebarInset>
    </AppShell>
  );
}
