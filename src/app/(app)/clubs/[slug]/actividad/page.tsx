import { HistoryIcon, LockIcon } from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { listAuditLog, type AuditEntry } from "@/members";
import { loadClub, loadPermissions } from "@/lib/club-data";
import { getDb } from "@/lib/db";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Actividad" };

const timeFormat = new Intl.DateTimeFormat("es-ES", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Madrid",
});

function Name({ children }: { children: ReactNode }) {
  return <span className="font-medium text-foreground">{children}</span>;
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
              de <code className="font-mono text-xs">{from}</code> a <code className="font-mono text-xs">{to}</code>
            </>
          ) : null}
        </>
      );
    default:
      return (
        <>
          {actor} · <code className="font-mono text-xs">{entry.action}</code>
        </>
      );
  }
}

export default async function ActivityPage({ params }: { params: Promise<{ slug: string }> }) {
  const { user } = await requireSession();
  const { slug } = await params;
  const club = await loadClub(slug);
  const permissions = await loadPermissions(user.id, club.id);

  if (!permissions.includes("club.manage")) {
    return (
      <Empty className="border border-solid bg-card">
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

  if (entries.length === 0) {
    return (
      <Empty className="border border-solid bg-card">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <HistoryIcon />
          </EmptyMedia>
          <EmptyTitle>Todavía no hay actividad</EmptyTitle>
          <EmptyDescription>Cada alta, baja o cambio de rol aparecerá aquí.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <section aria-labelledby="activity-heading" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id="activity-heading" className="text-xl">
          Registro de actividad
        </h2>
        <p className="text-sm text-muted-foreground">
          Cada cambio de miembros y roles se guarda en la misma transacción que el cambio. Los más recientes primero.
        </p>
      </div>
      <ol className="border bg-card">
        {entries.map((entry) => (
          <li key={entry.id} className="grid gap-1 border-b px-4 py-3 last:border-b-0 sm:grid-cols-[9rem_1fr] sm:gap-4">
            <time dateTime={entry.createdAt.toISOString()} className="font-mono text-xs text-muted-foreground sm:pt-0.5">
              {timeFormat.format(entry.createdAt)}
            </time>
            <p className="text-sm text-muted-foreground">{describe(entry)}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
