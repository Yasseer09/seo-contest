"use client";

import { PanelLeftIcon } from "lucide-react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { Fragment } from "react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useSidebar } from "@/components/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { MyClub } from "@/members";
import { useShell, useShortcutLabel } from "./app-shell";

const SECTION_LABEL: Record<string, string> = { roles: "Roles y permisos", actividad: "Actividad" };

interface Crumb {
  label: string;
  href?: string;
}

function useCrumbs(clubs: MyClub[]): Crumb[] {
  const { slug } = useParams<{ slug?: string }>();
  const pathname = usePathname();
  if (pathname === "/clubs") return [{ label: "Inicio" }];
  const club = clubs.find((item) => item.slug === slug);
  if (!club) return [{ label: "Inicio", href: "/clubs" }];
  const section = SECTION_LABEL[pathname.split("/")[3] ?? ""] ?? "Miembros";
  return [{ label: "Inicio", href: "/clubs" }, { label: club.name, href: `/clubs/${club.slug}` }, { label: section }];
}

/** Opens the sheet on phones; on desktop it pins or unpins the sidebar, like ⌘B / Ctrl+B. */
function ShellTrigger() {
  const { isMobile, openMobile, setOpenMobile } = useSidebar();
  const { pinned, togglePinned } = useShell();
  const shortcut = useShortcutLabel();

  if (isMobile) {
    return (
      <Button
        variant="ghost"
        size="sm"
        data-shell-trigger
        aria-expanded={openMobile}
        onClick={() => setOpenMobile(true)}
        className="-ml-1 h-9 px-2"
      >
        <PanelLeftIcon data-icon="inline-start" aria-hidden />
        Menú
      </Button>
    );
  }

  const label = pinned ? "Soltar la barra lateral" : "Fijar la barra lateral";
  return (
    <Tooltip key={String(pinned)}>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          data-shell-trigger
          aria-label={label}
          aria-pressed={pinned}
          onClick={togglePinned}
          className="-ml-1"
        >
          <PanelLeftIcon aria-hidden />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom">
        {label}
        <kbd className="ml-1 font-mono opacity-70">{shortcut}</kbd>
      </TooltipContent>
    </Tooltip>
  );
}

export function Topbar({ clubs }: { clubs: MyClub[] }) {
  const crumbs = useCrumbs(clubs);

  return (
    <header className="sticky top-0 z-20 flex h-12 shrink-0 items-center gap-2 border-b bg-background px-3 md:px-4">
      <ShellTrigger />
      <Separator orientation="vertical" className="mx-1 data-[orientation=vertical]:h-4" />
      <nav aria-label="Ruta" className="min-w-0 text-sm">
        <ol className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
          {crumbs.map((crumb, index) => {
            const last = index === crumbs.length - 1;
            return (
              <Fragment key={crumb.label}>
                {index > 0 ? (
                  <li aria-hidden className={index === 1 ? "hidden sm:block" : undefined}>
                    /
                  </li>
                ) : null}
                <li className={index === 0 && crumbs.length > 1 ? "hidden sm:block" : "min-w-0 truncate"}>
                  {crumb.href ? (
                    <Link href={crumb.href} className="rounded-sm transition-colors hover:text-foreground">
                      {crumb.label}
                    </Link>
                  ) : (
                    <span aria-current={last ? "page" : undefined} className="font-medium text-foreground">
                      {crumb.label}
                    </span>
                  )}
                </li>
              </Fragment>
            );
          })}
        </ol>
      </nav>
    </header>
  );
}
