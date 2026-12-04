import { HistoryIcon, LockIcon } from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { type AuditEntry, listAuditLog } from "@/members";
import { loadClub, loadPermissions } from "@/lib/club-data";
import { getDb } from "@/lib/db";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Actividad" };

const dayFormat = new Intl.DateTimeFormat("es-ES", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Madrid",
});
const timeFormat = new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });

function Name({ children }: { children: ReactNode }) {
  return <span className="font-medium text-foreground">{children}</span>;
}

function Code({ children }: { children: ReactNode }) {
  return <code className="rounded-sm bg-muted px-1 py-px font-mono text-xs text-foreground">{children}</code>;
}

function describe(entry: AuditEntry): ReactNode {
  const actor = <Name>{entry.actorName ?? "Una cuenta eliminada"}</Name>;
  const target = <Name>{entry.targetName ?? "una cuenta eliminada"}</Name>;
  const self = entry.actorId !== null && entry.actorId === entry.targetUserId;
  const from = typeof entry.details.from === "string" ? entry.details.from : null;
  const to = typeof entry.details.to === "string" ? entry.details.to : null;

  switch (entry.action) {
    case "club.created":
      return <>{actor} creó el club</>;
    case "member.added":
      return <>{actor} añadió a {target}</>;
    case "membership.requested":
      return self ? <>{actor} pidió unirse al club</> : <>{actor} pidió acceso para {target}</>;
    case "membership.approved":
      return <>{actor} aprobó la solicitud de {target}</>;
    case "member.reactivated":
      return <>{actor} reactivó a {target}</>;
    case "member.deactivated":
      return <>{actor} dio de baja a {target}</>;
    case "member.deleted":
      return <>{actor} eliminó a {target} del club</>;
    case "role.assigned":
      return (
        <>
          {actor} cambió el rol de {target}
          {from && to ? (
            <>
              {" "}
              de <Code>{from}</Code> a <Code>{to}</Code>
            </>
          ) : null}
        </>
      );
    default:
      return (
        <>
          {actor}: <Code>{entry.action}</Code>
        </>
      );
  }
}

/** Groups entries (newest first) by their day in Madrid, keeping the order. */
function byDay(entries: AuditEntry[]): { day: string; entries: AuditEntry[] }[] {
  const groups: { day: string; entries: AuditEntry[] }[] = [];
  for (const entry of entries) {
    const day = dayFormat.format(entry.createdAt);
    const last = groups.at(-1);
    if (last?.day === day) last.entries.push(entry);
    else groups.push({ day, entries: [entry] });
  }
  return groups;
}

export default async function ActivityPage({ params }: { params: Promise<{ slug: string }> }) {
  const { user } = await requireSession();
  const { slug } = await params;
  const club = await loadClub(slug);
  const permissions = await loadPermissions(user.id, club.id);

  if (!permissions.includes("club.manage")) {
    return (
      <Empty className="rounded-xl border border-solid bg-card py-14">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <LockIcon />
          </EmptyMedia>
          <EmptyTitle>Sin permiso para ver la actividad</EmptyTitle>
          <EmptyDescription>
            El historial de cambios de {club.name} solo lo ven quienes tienen el permiso{" "}
            <code className="font-mono">club.manage</code> (los ADMIN del club).
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const entries = await listAuditLog(await getDb(), user.id, club.id);

  return (
    <section aria-labelledby="activity-heading" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id="activity-heading" className="text-base">
          Registro de actividad
        </h2>
        <p className="text-sm text-muted-foreground">
          Cada cambio de miembros y roles se guarda en la misma transacción que el cambio. Lo más reciente, primero.
        </p>
      </div>
      {entries.length === 0 ? (
        <Empty className="rounded-xl border border-solid bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <HistoryIcon />
            </EmptyMedia>
            <EmptyTitle>Todavía no hay actividad</EmptyTitle>
            <EmptyDescription>Cada alta, baja o cambio de rol aparecerá aquí.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          {byDay(entries).map((group) => (
            <section key={group.day} aria-label={group.day}>
              <h3 className="border-b bg-muted/70 px-4 py-2 text-xs font-medium text-muted-foreground first-letter:uppercase">
                {group.day}
              </h3>
              <ol>
                {group.entries.map((entry) => (
                  <li
                    key={entry.id}
                    className="grid gap-1 border-b px-4 py-3 text-sm last:border-b-0 sm:grid-cols-[5rem_minmax(0,1fr)] sm:gap-4"
                  >
                    <time
                      dateTime={entry.createdAt.toISOString()}
                      className="font-mono text-xs text-muted-foreground tabular-nums sm:pt-0.5"
                    >
                      {timeFormat.format(entry.createdAt)}
                    </time>
                    <p className="text-muted-foreground">{describe(entry)}</p>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}
    </section>
  );
}
