import { ChevronRightIcon, UsersIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CreateClubDialog } from "@/components/clubs/create-club-dialog";
import { RoleBadge } from "@/components/role-badge";
import { StatusBadge } from "@/components/status-badge";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listMembers, type MyClub } from "@/members";
import { loadMyClubs, loadPermissions } from "@/lib/club-data";
import { getDb } from "@/lib/db";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Tus clubes" };

interface ClubRow extends MyClub {
  /** Null when the viewer cannot read the directory (pending or inactive membership). */
  members: number | null;
  /** Null unless the viewer can approve requests (members.update). */
  pending: number | null;
}

async function withCounts(userId: string, clubs: MyClub[]): Promise<ClubRow[]> {
  const db = await getDb();
  return Promise.all(
    clubs.map(async (club) => {
      const permissions = await loadPermissions(userId, club.id);
      if (!permissions.includes("members.read")) return { ...club, members: null, pending: null };
      const people = await listMembers(db, userId, club.id);
      return {
        ...club,
        members: people.filter((person) => person.status === "active").length,
        pending: permissions.includes("members.update")
          ? people.filter((person) => person.status === "pending").length
          : null,
      };
    }),
  );
}

export default async function ClubsPage() {
  const { user } = await requireSession();
  const clubs = await withCounts(user.id, await loadMyClubs(user.id));

  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl sm:text-[1.75rem] sm:leading-tight">Tus clubes</h1>
          <p className="text-sm text-muted-foreground">Los clubes en los que participas o has pedido entrar.</p>
        </div>
        {clubs.length > 0 ? <CreateClubDialog variant="outline" /> : null}
      </header>

      {clubs.length === 0 ? (
        <Empty className="rounded-xl border border-solid bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <UsersIcon />
            </EmptyMedia>
            <EmptyTitle>Aún no estás en ningún club</EmptyTitle>
            <EmptyDescription>Crea uno y serás su ADMIN, o pide a un ADMIN que te añada con tu email.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <CreateClubDialog />
          </EmptyContent>
        </Empty>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader className="bg-muted/70">
              <TableRow className="hover:bg-transparent">
                <TableHead className="h-9 pl-4 text-xs text-muted-foreground">Club</TableHead>
                <TableHead className="hidden h-9 text-xs text-muted-foreground sm:table-cell">Tu rol</TableHead>
                <TableHead className="hidden h-9 text-xs text-muted-foreground md:table-cell">Estado</TableHead>
                <TableHead className="hidden h-9 text-right text-xs text-muted-foreground md:table-cell">Miembros</TableHead>
                <TableHead className="hidden h-9 text-right text-xs text-muted-foreground md:table-cell">
                  Solicitudes
                </TableHead>
                <TableHead className="h-9 w-12 pr-4">
                  <span className="sr-only">Abrir</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {clubs.map((club) => (
                // The club name link stretches over the row, so the whole row opens the club.
                <TableRow key={club.id} className="relative">
                  <TableCell className="py-3 pl-4 whitespace-normal">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        aria-hidden
                        className="grid size-9 shrink-0 place-items-center rounded-md bg-primary text-sm font-bold text-primary-foreground"
                      >
                        {club.name.charAt(0)}
                      </span>
                      <div className="flex min-w-0 flex-col">
                        <Link
                          href={`/clubs/${club.slug}`}
                          className="truncate font-medium after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-md focus-visible:after:outline-2 focus-visible:after:outline-ring focus-visible:after:-outline-offset-2"
                        >
                          {club.name}
                        </Link>
                        <span className="truncate font-mono text-xs text-muted-foreground">/{club.slug}</span>
                        <span className="mt-2 flex flex-wrap items-center gap-2 sm:hidden">
                          <RoleBadge role={club.role} />
                          <StatusBadge status={club.status} />
                        </span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <span className="flex items-center gap-2">
                      <RoleBadge role={club.role} />
                      <StatusBadge status={club.status} className="md:hidden" />
                    </span>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <StatusBadge status={club.status} />
                  </TableCell>
                  <TableCell className="hidden text-right font-mono tabular-nums md:table-cell">
                    <Count value={club.members} />
                  </TableCell>
                  <TableCell className="hidden text-right font-mono tabular-nums md:table-cell">
                    <Count value={club.pending} highlight />
                  </TableCell>
                  <TableCell className="pr-4 text-right">
                    <ChevronRightIcon aria-hidden className="ml-auto size-4 text-muted-foreground" />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

function Count({ value, highlight = false }: { value: number | null; highlight?: boolean }) {
  if (value === null) return <span className="sr-only">Sin acceso</span>;
  if (highlight && value > 0) return <span className="font-medium text-warning">{value}</span>;
  return <span className={value === 0 ? "text-muted-foreground" : undefined}>{value}</span>;
}
