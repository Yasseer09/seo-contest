"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import type { MyClub } from "@/members";
import { ThemeToggle } from "./theme-toggle";

const SECTION_LABEL: Record<string, string> = { roles: "Roles y permisos", actividad: "Actividad" };

export function Topbar({ clubs }: { clubs: MyClub[] }) {
  const { slug } = useParams<{ slug?: string }>();
  const pathname = usePathname();
  const club = clubs.find((item) => item.slug === slug);
  const section = SECTION_LABEL[pathname.split("/")[3] ?? ""] ?? (club ? "Miembros" : null);

  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b px-3 md:px-4">
      <SidebarTrigger className="-ml-1" aria-label="Mostrar u ocultar la barra lateral" />
      <Separator orientation="vertical" className="mr-1 data-[orientation=vertical]:h-4" />
      <nav aria-label="Ruta" className="min-w-0 text-sm">
        <ol className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
          <li className="hidden sm:block">
            <Link href="/clubs" className="hover:text-foreground">
              Clubes
            </Link>
          </li>
          {club ? (
            <>
              <li aria-hidden className="hidden sm:block">
                /
              </li>
              <li className="min-w-0 truncate">
                <Link href={`/clubs/${club.slug}`} className="hover:text-foreground">
                  {club.name}
                </Link>
              </li>
              {section ? (
                <>
                  <li aria-hidden>/</li>
                  <li aria-current="page" className="truncate text-foreground">
                    {section}
                  </li>
                </>
              ) : null}
            </>
          ) : (
            <li aria-current="page" className="text-foreground sm:hidden">
              Clubes
            </li>
          )}
        </ol>
      </nav>
      <div className="ml-auto flex items-center gap-1">
        <ThemeToggle />
      </div>
    </header>
  );
}
