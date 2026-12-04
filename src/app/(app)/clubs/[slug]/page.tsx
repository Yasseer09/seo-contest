import { ClockIcon, LockIcon, SearchXIcon, UserXIcon } from "lucide-react";
import type { Metadata } from "next";
import { AddMemberDialog } from "@/components/members/add-member-dialog";
import { MemberActions, RoleSelect } from "@/components/members/member-actions";
import { MemberFilters, type MemberFilterValues } from "@/components/members/member-filters";
import { RequestAccessButton } from "@/components/members/request-access-button";
import { StatusBadge } from "@/components/status-badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listMembers, type MembershipStatus, type RoleName } from "@/members";
import { loadClub, loadMyMembership, loadPermissions } from "@/lib/club-data";
import { getDb } from "@/lib/db";
import { initials, ROLE_ORDER } from "@/lib/labels";
import { requireSession } from "@/lib/session";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const club = await loadClub(slug);
  return { title: `Miembros de ${club.name}` };
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Search params are untrusted: keep only values the directory understands. */
function parseFilters(raw: Record<string, string | string[] | undefined>): MemberFilterValues {
  const q = first(raw.q)?.trim().slice(0, 100) || undefined;
  const role = first(raw.role);
  const status = first(raw.status);
  return {
    q,
    role: ROLE_ORDER.includes(role as RoleName) ? (role as RoleName) : undefined,
    status: (["active", "pending", "inactive"] as const).includes(status as MembershipStatus)
      ? (status as MembershipStatus)
      : undefined,
  };
}

export default async function MembersPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: SearchParams;
}) {
  const { user } = await requireSession();
  const { slug } = await params;
  const club = await loadClub(slug);
  const permissions = await loadPermissions(user.id, club.id);

  if (!permissions.includes("members.read")) {
    const membership = await loadMyMembership(user.id, club.id);
    return <NoDirectoryAccess slug={club.slug} clubName={club.name} status={membership?.status ?? null} />;
  }

  const filters = parseFilters(await searchParams);
  const members = await listMembers(await getDb(), user.id, club.id, {
    search: filters.q,
    role: filters.role,
    status: filters.status,
  });
  const filtered = Boolean(filters.q || filters.role || filters.status);

  return (
    <section aria-labelledby="directory-heading" className="flex flex-col gap-4">
      <h2 id="directory-heading" className="sr-only">
        Directorio de miembros
      </h2>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <MemberFilters key={`${filters.q ?? ""}|${filters.role ?? ""}|${filters.status ?? ""}`} values={filters} />
        <AddMemberDialog slug={club.slug} clubName={club.name} allowed={permissions.includes("members.create")} />
      </div>

      <p className="font-mono text-xs text-muted-foreground" aria-live="polite">
        {members.length === 1 ? "1 persona" : `${members.length} personas`}
        {filtered ? " con estos filtros" : ""}
      </p>

      {members.length === 0 ? (
        <Empty className="border border-solid bg-card">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <SearchXIcon />
            </EmptyMedia>
            <EmptyTitle>{filtered ? "Nadie coincide con la búsqueda" : "Este club aún no tiene miembros"}</EmptyTitle>
            <EmptyDescription>
              {filtered ? "Prueba con otro nombre o quita algún filtro." : "Añade a la primera persona con su email."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4">Persona</TableHead>
                <TableHead className="hidden md:table-cell">Rol</TableHead>
                <TableHead className="hidden md:table-cell">Estado</TableHead>
                <TableHead className="hidden pr-4 text-right md:table-cell">
                  <span className="sr-only">Acciones</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.map((member) => (
                <TableRow key={member.userId} className={member.status === "inactive" ? "text-muted-foreground" : undefined}>
                  <TableCell className="py-3 pl-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar className="hidden size-8 sm:flex">
                        <AvatarFallback className="font-mono text-xs">{initials(member.name)}</AvatarFallback>
                      </Avatar>
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <span className="flex items-center gap-1.5 font-medium text-foreground">
                          <span className="truncate">{member.name}</span>
                          {member.userId === user.id ? (
                            <span className="font-mono text-xs font-normal text-muted-foreground">(tú)</span>
                          ) : null}
                        </span>
                        <span className="max-w-[16rem] truncate text-xs text-muted-foreground md:max-w-none">
                          {member.email}
                        </span>
                      </div>
                    </div>
                    {/* Phones: role, status and actions stack under the name instead of extra columns. */}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 md:hidden">
                      <div className="flex items-center gap-2">
                        <RoleSelect slug={club.slug} member={member} permissions={permissions} />
                        <StatusBadge status={member.status} />
                      </div>
                      <MemberActions slug={club.slug} member={member} permissions={permissions} />
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <RoleSelect slug={club.slug} member={member} permissions={permissions} />
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <StatusBadge status={member.status} />
                  </TableCell>
                  <TableCell className="hidden pr-4 md:table-cell">
                    <MemberActions slug={club.slug} member={member} permissions={permissions} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}

function NoDirectoryAccess({
  slug,
  clubName,
  status,
}: {
  slug: string;
  clubName: string;
  status: MembershipStatus | null;
}) {
  const copy =
    status === "pending"
      ? {
          icon: <ClockIcon />,
          title: "Tu solicitud está pendiente",
          body: `Un ADMIN o MANAGER de ${clubName} tiene que aprobarla. Cuando lo haga verás aquí el directorio.`,
        }
      : status === "inactive"
        ? {
            icon: <UserXIcon />,
            title: "Tu membresía está inactiva",
            body: `Pide a un ADMIN o MANAGER de ${clubName} que te reactive para volver a ver el directorio.`,
          }
        : status === "active"
          ? {
              icon: <LockIcon />,
              title: "Tu rol no permite ver el directorio",
              body: "Para ver a los miembros necesitas el permiso members.read.",
            }
          : {
              icon: <LockIcon />,
              title: "El directorio es solo para miembros",
              body: `Pide acceso a ${clubName}. Un ADMIN o MANAGER revisará tu solicitud.`,
            };

  return (
    <Empty className="border border-solid bg-card">
      <EmptyHeader>
        <EmptyMedia variant="icon">{copy.icon}</EmptyMedia>
        <EmptyTitle>{copy.title}</EmptyTitle>
        <EmptyDescription>{copy.body}</EmptyDescription>
      </EmptyHeader>
      {status === null ? (
        <EmptyContent>
          <RequestAccessButton slug={slug} />
        </EmptyContent>
      ) : null}
    </Empty>
  );
}
