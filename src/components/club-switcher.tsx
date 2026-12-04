"use client";

import { CheckIcon, ChevronsUpDownIcon, LayoutGridIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { MyClub } from "@/members";

export function ClubSwitcher({ clubs }: { clubs: MyClub[] }) {
  const params = useParams<{ slug?: string }>();
  const current = clubs.find((club) => club.slug === params.slug);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="max-w-[11rem] justify-between gap-2 font-mono sm:max-w-[16rem]">
          <span className="truncate">{current?.name ?? "Mis clubes"}</span>
          <ChevronsUpDownIcon data-icon="inline-end" className="opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel>Cambiar de club</DropdownMenuLabel>
        <DropdownMenuGroup>
          {clubs.map((club) => (
            <DropdownMenuItem key={club.id} asChild>
              <Link href={`/clubs/${club.slug}`} className="justify-between">
                <span className="truncate">{club.name}</span>
                {club.slug === params.slug ? <CheckIcon aria-label="Club actual" /> : null}
              </Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem asChild>
            <Link href="/clubs">
              <LayoutGridIcon />
              Todos mis clubes
            </Link>
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
