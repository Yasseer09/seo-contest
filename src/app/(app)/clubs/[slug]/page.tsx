import { ClockIcon, LockIcon, SearchXIcon, UserXIcon } from "lucide-react";
import type { Metadata } from "next";
import { AddMemberDialog } from "@/components/members/add-member-dialog";
import { MemberActions, RoleSelect } from "@/components/members/member-actions";
import { MemberFilters, type MemberFilterValues } from "@/components/members/member-filters";
import { RequestAccessButton } from "@/components/members/request-access-button";
import { PersonAvatar } from "@/components/person-avatar";
import { RoleBadge } from "@/components/role-badge";
import { StatusBadge } from "@/components/status-badge";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listMembers, type MemberSummary, type MembershipStatus, type RoleName } from "@/members";
import { loadClub, loadMyMembership, loadPermissions } from "@/lib/club-data";
import { getDb } from "@/lib/db";
import { ROLE_ORDER } from "@/lib/labels";
import { directoryControls, memberControls } from "@/lib/member-controls";
import { requireSession } from "@/lib/session";
import { cn } from "@/lib/utils";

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
  // Controls follow the viewer's effective permissions. Hiding is UX: the server checks every action.
  const controls = directoryControls(members, permissions);

  return (
    <section aria-labelledby="directory-heading" className="flex flex-col gap-4">
      <h2 id="directory-heading" className="sr-only">
        Directorio de miembros
      </h2>
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <MemberFilters key={`${filters.q ?? ""}|${filters.role ?? ""}|${filters.status ?? ""}`} values={filters} />
        <div className="flex items-center justify-between gap-4 xl:justify-end">
          <p className="font-mono text-xs text-muted-foreground tabular-nums" aria-live="polite">
            {members.length === 1 ? "1 persona" : `${members.length} personas`}
            {filtered ? " con estos filtros" : ""}
          </p>
          {controls.canAdd ? (
            // The dialog belongs to the invitation lane; only its trigger's type is aligned here.
            <div className="[&_button]:h-10 [&_button]:font-sans md:[&_button]:h-9">
              <AddMemberDialog slug={club.slug} clubName={club.name} allowed />
            </div>
          ) : null}
        </div>
      </div>

      {members.length === 0 ? (
        <Empty className="rounded-xl border border-solid bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <SearchXIcon />
            </EmptyMedia>
            <EmptyTitle>{filtered ? "Nadie coincide con la búsqueda" : "Este club aún no tiene miembros"}</EmptyTitle>
            <EmptyDescription>
              {filtered
                ? "Prueba con otro nombre o quita algún filtro."
                : controls.canAdd
                  ? "Añade a la primera persona con el email de su cuenta SEA."
                  : "Cuando alguien entre en el club aparecerá aquí."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader className="bg-muted/70">
              <TableRow className="hover:bg-transparent">
                <TableHead className="h-9 pl-4 text-xs text-muted-foreground">Persona</TableHead>
                <TableHead className="hidden h-9 text-xs text-muted-foreground md:table-cell">Email</TableHead>
                <TableHead className="hidden h-9 text-xs text-muted-foreground md:table-cell">Rol</TableHead>
                <TableHead className="hidden h-9 text-xs text-muted-foreground md:table-cell">Estado</TableHead>
                {controls.actionsColumn ? (
                  <TableHead className="hidden h-9 pr-4 text-right md:table-cell">
                    <span className="sr-only">Acciones</span>
                  </TableHead>
                ) : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.map((member) => (
                <MemberRow
                  key={member.userId}
                  slug={club.slug}
                  member={member}
                  isViewer={member.userId === user.id}
                  {...memberControls(member, permissions)}
                  actionsColumn={controls.actionsColumn}
                />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}

function MemberRow({
  slug,
  member,
  isViewer,
  changeRole,
  actions,
  actionsColumn,
}: {
  slug: string;
  member: MemberSummary;
  isViewer: boolean;
  actionsColumn: boolean;
} & ReturnType<typeof memberControls>) {
  const inactive = member.status === "inactive";
  const role = changeRole ? <RoleSelect slug={slug} member={member} /> : <RoleBadge role={member.role} />;
  const rowActions = <MemberActions slug={slug} member={member} actions={actions} />;

  return (
    <TableRow>
      <TableCell className="py-3 pl-4 whitespace-normal md:py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <PersonAvatar
            name={member.name}
            image={member.image}
            className={cn("size-9", inactive && "opacity-60 grayscale")}
          />
          <div className="flex min-w-0 flex-col">
            <span className={cn("flex items-baseline gap-1.5 font-medium", inactive && "text-muted-foreground")}>
              <span className="truncate">{member.name}</span>
              {isViewer ? <span className="shrink-0 text-xs font-normal text-muted-foreground">(tú)</span> : null}
            </span>
            <span className="truncate font-mono text-xs text-muted-foreground md:hidden">{member.email}</span>
          </div>
        </div>
        {/* Phones: role, status and actions stack under the person instead of extra columns. */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 md:hidden">
          <div className="flex items-center gap-3">
            {role}
            <StatusBadge status={member.status} />
          </div>
          {rowActions}
        </div>
      </TableCell>
      <TableCell className="hidden max-w-[22rem] truncate font-mono text-[0.8125rem] text-muted-foreground md:table-cell">
        {member.email}
      </TableCell>
      <TableCell className="hidden md:table-cell">{role}</TableCell>
      <TableCell className="hidden md:table-cell">
        <StatusBadge status={member.status} />
      </TableCell>
      {actionsColumn ? <TableCell className="hidden pr-3 md:table-cell">{rowActions}</TableCell> : null}
    </TableRow>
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
    <Empty className="rounded-xl border border-solid bg-card py-14">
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
