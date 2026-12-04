"use client";

import {
  ChevronsUpDownIcon,
  HistoryIcon,
  HouseIcon,
  LogOutIcon,
  type LucideIcon,
  PinIcon,
  PinOffIcon,
  ShieldCheckIcon,
  UsersRoundIcon,
} from "lucide-react";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useTransition } from "react";
import { toast } from "sonner";
import { PersonAvatar } from "@/components/person-avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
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
  useSidebar,
} from "@/components/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { MyClub } from "@/members";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { useShell, useShortcutLabel, useSidebarPeek } from "./app-shell";

export interface SidebarClub extends MyClub {
  /** From the viewer's effective permissions (club.manage). A hint for the menu only. */
  canSeeActivity: boolean;
}

export interface SidebarUser {
  name: string;
  email: string;
  image: string | null;
}

export function AppSidebar({ user, clubs }: { user: SidebarUser; clubs: SidebarClub[] }) {
  const pathname = usePathname();
  const { slug } = useParams<{ slug?: string }>();
  const current = clubs.find((club) => club.slug === slug);
  const peek = useSidebarPeek();

  return (
    <Sidebar variant="inset" collapsible="icon" {...peek}>
      <SidebarHeader>
        <Brand />
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarMenu>
            <NavItem href="/clubs" label="Inicio" icon={HouseIcon} active={pathname === "/clubs"} />
          </SidebarMenu>
        </SidebarGroup>

        {current ? (
          <SidebarGroup>
            <SidebarGroupLabel>{current.name}</SidebarGroupLabel>
            <SidebarMenu>
              <NavItem
                href={`/clubs/${current.slug}`}
                label="Miembros"
                icon={UsersRoundIcon}
                active={pathname === `/clubs/${current.slug}`}
              />
              <NavItem
                href={`/clubs/${current.slug}/roles`}
                label="Roles y permisos"
                icon={ShieldCheckIcon}
                active={pathname === `/clubs/${current.slug}/roles`}
              />
              {current.canSeeActivity ? (
                <NavItem
                  href={`/clubs/${current.slug}/actividad`}
                  label="Actividad"
                  icon={HistoryIcon}
                  active={pathname === `/clubs/${current.slug}/actividad`}
                />
              ) : null}
            </SidebarMenu>
          </SidebarGroup>
        ) : null}

        {clubs.length > 0 ? (
          <SidebarGroup>
            <SidebarGroupLabel>Tus clubes</SidebarGroupLabel>
            <SidebarMenu>
              {clubs.map((club) => (
                <ClubItem key={club.id} club={club} isCurrent={club.slug === slug} />
              ))}
            </SidebarMenu>
          </SidebarGroup>
        ) : null}
      </SidebarContent>

      <SidebarFooter>
        <AccountMenu user={user} />
      </SidebarFooter>
    </Sidebar>
  );
}

function useCloseOnMobile() {
  const { isMobile, setOpenMobile } = useSidebar();
  return () => {
    if (isMobile) setOpenMobile(false);
  };
}

function Brand() {
  const { pinned, togglePinned } = useShell();
  const { isMobile } = useSidebar();
  const closeOnMobile = useCloseOnMobile();
  const label = pinned ? "Soltar la barra lateral" : "Fijar la barra lateral";
  const shortcut = useShortcutLabel();

  function onPinClick() {
    const unpinning = pinned;
    togglePinned();
    // The pin button hides in the rail: hand focus to the topbar control that reopens it.
    if (unpinning) document.querySelector<HTMLElement>("[data-shell-trigger]")?.focus();
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem className="flex items-center gap-1">
        <SidebarMenuButton size="lg" asChild tooltip="Inicio" className="min-w-0 flex-1">
          <Link href="/clubs" onClick={closeOnMobile} aria-label="SEA, Miembros y roles: ir al inicio">
            <span
              aria-hidden
              className="grid size-8 shrink-0 place-items-center rounded-md bg-sidebar-primary text-sm font-bold text-sidebar-primary-foreground"
            >
              S
            </span>
            <span className="grid min-w-0 flex-1 leading-tight">
              <span className="truncate text-sm font-semibold text-sidebar-accent-foreground">SEA</span>
              <span className="truncate text-xs text-sidebar-muted">Miembros y roles</span>
            </span>
          </Link>
        </SidebarMenuButton>
        {isMobile ? null : (
          // Remounts on toggle so a tooltip opened before the click cannot outlive the button it labels.
          <Tooltip key={String(pinned)}>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={onPinClick}
                aria-label={label}
                aria-pressed={pinned}
                className="grid size-8 shrink-0 place-items-center rounded-md text-sidebar-muted outline-hidden transition-colors group-data-[collapsible=icon]:hidden hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring active:bg-sidebar-accent [&>svg]:size-4"
              >
                {pinned ? <PinOffIcon aria-hidden /> : <PinIcon aria-hidden />}
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">
              {label}
              <kbd className="ml-1 font-mono opacity-70">{shortcut}</kbd>
            </TooltipContent>
          </Tooltip>
        )}
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

function NavItem({ href, label, icon: Icon, active }: { href: string; label: string; icon: LucideIcon; active: boolean }) {
  const closeOnMobile = useCloseOnMobile();
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={active} tooltip={label}>
        <Link href={href} onClick={closeOnMobile} aria-current={active ? "page" : undefined}>
          {/* The current page's icon takes the SEA red: the one place the accent marks location. */}
          <Icon aria-hidden className={cn(active && "text-sidebar-primary")} />
          <span>{label}</span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

const STATUS_HINT: Record<MyClub["status"], string | null> = {
  active: null,
  pending: "Pendiente",
  inactive: "Inactiva",
};

function ClubItem({ club, isCurrent }: { club: SidebarClub; isCurrent: boolean }) {
  const closeOnMobile = useCloseOnMobile();
  const hint = STATUS_HINT[club.status];
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild tooltip={club.name} className="pr-16">
        <Link href={`/clubs/${club.slug}`} onClick={closeOnMobile}>
          <span
            aria-hidden
            className={cn(
              "grid size-4 shrink-0 place-items-center rounded-[3px] text-[0.625rem] font-bold leading-none",
              isCurrent
                ? "bg-sidebar-accent-foreground text-sidebar"
                : "bg-sidebar-accent text-sidebar-foreground ring-1 ring-sidebar-border",
            )}
          >
            {club.name.charAt(0)}
          </span>
          <span className={cn(isCurrent && "font-medium text-sidebar-accent-foreground")}>{club.name}</span>
        </Link>
      </SidebarMenuButton>
      <SidebarMenuBadge className="font-mono text-[0.625rem] font-normal text-sidebar-muted">
        {hint ?? club.role}
      </SidebarMenuBadge>
    </SidebarMenuItem>
  );
}

const THEMES = [
  { value: "system", label: "Como el sistema" },
  { value: "light", label: "Claro" },
  { value: "dark", label: "Oscuro" },
] as const;

function AccountMenu({ user }: { user: SidebarUser }) {
  const router = useRouter();
  const { isMobile } = useSidebar();
  const { setHeld } = useShell();
  const { theme, setTheme } = useTheme();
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
        <DropdownMenu onOpenChange={setHeld}>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size="lg" tooltip={user.name} className="data-open:bg-sidebar-accent">
              <PersonAvatar name={user.name} image={user.image} className="after:border-sidebar-border" />
              <span className="grid min-w-0 flex-1 text-left leading-tight">
                <span className="truncate text-sm font-medium text-sidebar-accent-foreground">{user.name}</span>
                <span className="truncate font-mono text-[0.6875rem] text-sidebar-muted">{user.email}</span>
              </span>
              <ChevronsUpDownIcon aria-hidden className="ml-auto text-sidebar-muted" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent side={isMobile ? "top" : "right"} align="end" sideOffset={8} className="w-64">
            <DropdownMenuLabel className="flex items-center gap-2.5 py-2">
              <PersonAvatar name={user.name} image={user.image} />
              <span className="grid min-w-0 leading-tight">
                <span className="truncate text-sm font-medium text-foreground">{user.name}</span>
                <span className="truncate font-mono text-xs font-normal text-muted-foreground">{user.email}</span>
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Tema</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={theme ?? "system"} onValueChange={setTheme}>
                {THEMES.map((option) => (
                  <DropdownMenuRadioItem key={option.value} value={option.value}>
                    {option.label}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={signOut} disabled={pending}>
              <LogOutIcon aria-hidden />
              Cerrar sesión
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
