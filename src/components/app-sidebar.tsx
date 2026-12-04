"use client";

import { ChevronsUpDownIcon, LayoutGridIcon, LockIcon, LogOutIcon } from "lucide-react";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { authClient } from "@/lib/auth-client";
import { initials } from "@/lib/labels";
import type { MyClub } from "@/members";

interface AppSidebarProps {
  user: { name: string; email: string };
  clubs: MyClub[];
}

const ROLE_LABEL = { ADMIN: "Admin", MANAGER: "Manager", MEMBER: "Miembro" } as const;

export function AppSidebar({ user, clubs }: AppSidebarProps) {
  const pathname = usePathname();
  const { slug } = useParams<{ slug?: string }>();
  const { isMobile, setOpenMobile } = useSidebar();

  const closeOnMobile = () => {
    if (isMobile) setOpenMobile(false);
  };

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild tooltip="Mis clubes">
              <Link href="/clubs" onClick={closeOnMobile} aria-label="SEA · Miembros y roles, ir a mis clubes">
                <span
                  aria-hidden
                  className="grid size-8 shrink-0 place-items-center rounded-md bg-brand font-mono text-sm font-semibold text-brand-foreground"
                >
                  S
                </span>
                <span className="grid flex-1 text-left leading-tight">
                  <span className="truncate font-mono text-sm font-semibold tracking-wide">SEA</span>
                  <span className="truncate text-xs text-sidebar-foreground/65">Miembros y roles</span>
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Mis clubes</SidebarGroupLabel>
          <SidebarMenu>
            {clubs.map((club) => {
              const base = `/clubs/${club.slug}`;
              const isCurrent = club.slug === slug;
              // A hint only: the activity page checks club.manage on the server.
              const canSeeActivity = club.role === "ADMIN" && club.status === "active";
              const sections = [
                { href: base, label: "Miembros" },
                { href: `${base}/roles`, label: "Roles y permisos" },
                { href: `${base}/actividad`, label: "Actividad", locked: !canSeeActivity },
              ];
              return (
                <SidebarMenuItem key={club.id}>
                  <SidebarMenuButton asChild isActive={isCurrent} tooltip={club.name}>
                    <Link href={base} onClick={closeOnMobile}>
                      <span
                        aria-hidden
                        className="grid size-4 shrink-0 place-items-center font-mono text-[0.7rem] font-semibold"
                      >
                        {club.name.charAt(0)}
                      </span>
                      <span>{club.name}</span>
                    </Link>
                  </SidebarMenuButton>
                  {club.status === "active" ? (
                    <SidebarMenuBadge className="font-mono text-[0.65rem] uppercase tracking-wider text-sidebar-foreground/60">
                      {ROLE_LABEL[club.role]}
                    </SidebarMenuBadge>
                  ) : null}
                  {isCurrent ? (
                    <SidebarMenuSub>
                      {sections.map((section) => (
                        <SidebarMenuSubItem key={section.href}>
                          <SidebarMenuSubButton asChild isActive={pathname === section.href}>
                            <Link href={section.href} onClick={closeOnMobile}>
                              <span>{section.label}</span>
                              {section.locked ? (
                                <LockIcon aria-label="Necesitas club.manage" className="ml-auto size-3 opacity-60" />
                              ) : null}
                            </Link>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      ))}
                    </SidebarMenuSub>
                  ) : null}
                </SidebarMenuItem>
              );
            })}
            <SidebarMenuItem>
              <SidebarMenuButton asChild isActive={pathname === "/clubs"} tooltip="Todos los clubes">
                <Link href="/clubs" onClick={closeOnMobile}>
                  <LayoutGridIcon />
                  <span>Todos los clubes</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <AccountMenu name={user.name} email={user.email} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

function AccountMenu({ name, email }: { name: string; email: string }) {
  const router = useRouter();
  const { isMobile } = useSidebar();
  const [pending, startTransition] = useTransition();

  function signOut() {
    startTransition(async () => {
      const { error } = await authClient.signOut();
      if (error) {
        toast.error("No hemos podido cerrar la sesión. Inténtalo de nuevo.");
        return;
      }
      router.replace("/login");
      router.refresh();
    });
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size="lg" tooltip={name} className="data-open:bg-sidebar-accent">
              <Avatar className="size-8 rounded-md">
                <AvatarFallback className="rounded-md bg-sidebar-accent font-mono text-xs text-sidebar-accent-foreground">
                  {initials(name)}
                </AvatarFallback>
              </Avatar>
              <span className="grid flex-1 text-left leading-tight">
                <span className="truncate text-sm font-medium">{name}</span>
                <span className="truncate text-xs text-sidebar-foreground/65">{email}</span>
              </span>
              <ChevronsUpDownIcon className="ml-auto size-4 opacity-60" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent side={isMobile ? "bottom" : "right"} align="end" sideOffset={8} className="w-60">
            <DropdownMenuLabel className="flex flex-col gap-0.5">
              <span className="truncate text-sm font-medium text-foreground">{name}</span>
              <span className="truncate text-xs font-normal text-muted-foreground">{email}</span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={signOut} disabled={pending}>
              <LogOutIcon />
              Cerrar sesión
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
