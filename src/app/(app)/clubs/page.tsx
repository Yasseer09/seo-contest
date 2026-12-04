import { ArrowUpRightIcon, UsersIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CreateClubDialog } from "@/components/clubs/create-club-dialog";
import { RoleBadge } from "@/components/role-badge";
import { StatusBadge } from "@/components/status-badge";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import type { MyClub } from "@/members";
import { loadMyClubs } from "@/lib/club-data";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Mis clubes" };

const STATUS_NOTE: Record<MyClub["status"], string> = {
  active: "Miembro activo",
  pending: "Tu solicitud espera aprobación",
  inactive: "Tu membresía está inactiva",
};

export default async function ClubsPage() {
  const { user } = await requireSession();
  const clubs = await loadMyClubs(user.id);
  const firstName = user.name.split(" ")[0];

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <p className="font-mono text-sm text-muted-foreground">Hola, {firstName}</p>
          <h1 className="text-3xl sm:text-4xl">Tus clubes</h1>
        </div>
        {clubs.length > 0 ? <CreateClubDialog variant="outline" /> : null}
      </div>

      {clubs.length === 0 ? (
        <Empty className="border border-solid bg-card">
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
        <ul className="grid gap-px border bg-border sm:grid-cols-2 lg:grid-cols-3">
          {clubs.map((club) => (
            <li key={club.id} className="bg-card">
              <Link
                href={`/clubs/${club.slug}`}
                className="group flex h-full min-h-40 flex-col justify-between gap-6 p-5 transition-colors hover:bg-accent focus-visible:bg-accent"
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-xl leading-snug">{club.name}</h2>
                  <ArrowUpRightIcon
                    aria-hidden
                    className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-brand"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <RoleBadge role={club.role} />
                    <StatusBadge status={club.status} />
                  </div>
                  <p className="text-sm text-muted-foreground">{STATUS_NOTE[club.status]}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
