"use client";

import { SearchIcon, XIcon } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { MembershipStatus, RoleName } from "@/members";
import { ROLE_ORDER, STATUS_LABELS } from "@/lib/labels";

const ALL = "all";
const STATUSES: MembershipStatus[] = ["active", "pending", "inactive"];

export interface MemberFilterValues {
  q?: string;
  role?: RoleName;
  status?: MembershipStatus;
}

export function MemberFilters({ values }: { values: MemberFilterValues }) {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState(values.q ?? "");
  const [, startTransition] = useTransition();
  const debounce = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  function navigate(next: MemberFilterValues) {
    clearTimeout(debounce.current);
    const params = new URLSearchParams();
    if (next.q) params.set("q", next.q);
    if (next.role) params.set("role", next.role);
    if (next.status) params.set("status", next.status);
    const search = params.toString();
    startTransition(() => router.replace(search ? `${pathname}?${search}` : pathname, { scroll: false }));
  }

  useEffect(() => () => clearTimeout(debounce.current), []);

  function onQueryChange(text: string) {
    setQuery(text);
    clearTimeout(debounce.current);
    debounce.current = setTimeout(() => navigate({ ...values, q: text.trim() || undefined }), 250);
  }

  const filtered = Boolean(values.q || values.role || values.status);

  return (
    <search className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
      <div className="relative sm:w-80">
        <SearchIcon aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Buscar por nombre o email"
          aria-label="Buscar miembros por nombre o email"
          maxLength={100}
          className="h-11 bg-card pl-8 md:h-9"
        />
      </div>
      <div className="flex gap-2">
        <Select
          value={values.role ?? ALL}
          onValueChange={(role) => navigate({ ...values, q: query.trim() || undefined, role: role === ALL ? undefined : (role as RoleName) })}
        >
          <SelectTrigger className="h-11! flex-1 bg-card sm:w-40 sm:flex-none md:h-9!" aria-label="Filtrar por rol">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value={ALL}>Todos los roles</SelectItem>
              {ROLE_ORDER.map((role) => (
                <SelectItem key={role} value={role} className="font-mono">
                  {role}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Select
          value={values.status ?? ALL}
          onValueChange={(status) =>
            navigate({ ...values, q: query.trim() || undefined, status: status === ALL ? undefined : (status as MembershipStatus) })
          }
        >
          <SelectTrigger className="h-11! flex-1 bg-card sm:w-44 sm:flex-none md:h-9!" aria-label="Filtrar por estado">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value={ALL}>Todos los estados</SelectItem>
              {STATUSES.map((status) => (
                <SelectItem key={status} value={status}>
                  {STATUS_LABELS[status]}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
      {filtered ? (
        <Button
          variant="ghost"
          className="h-11 self-start md:h-9"
          onClick={() => {
            setQuery("");
            navigate({});
          }}
        >
          <XIcon data-icon="inline-start" />
          Quitar filtros
        </Button>
      ) : null}
    </search>
  );
}
