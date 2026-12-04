"use client";

import { LockIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function ClubNav({ slug, canSeeActivity }: { slug: string; canSeeActivity: boolean }) {
  const pathname = usePathname();
  const base = `/clubs/${slug}`;
  const links = [
    { href: base, label: "Miembros" },
    { href: `${base}/roles`, label: "Roles y permisos" },
    { href: `${base}/actividad`, label: "Actividad", locked: !canSeeActivity },
  ];

  return (
    <nav aria-label="Secciones del club" className="-mx-4 overflow-x-auto border-b px-4 sm:mx-0 sm:px-0">
      <ul className="flex min-w-max gap-6">
        {links.map((link) => {
          const active = pathname === link.href;
          return (
            <li key={link.href}>
              <Link
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "-mb-px flex items-center gap-1.5 border-b-2 border-transparent py-3 font-mono text-sm text-muted-foreground transition-colors hover:text-foreground",
                  active && "border-brand text-foreground",
                )}
              >
                {link.label}
                {link.locked ? <LockIcon aria-label="Necesitas club.manage" className="size-3.5" /> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
