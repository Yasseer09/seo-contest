import Link from "next/link";
import type { ReactNode } from "react";
import { RoleBadge } from "@/components/role-badge";
import { StatusBadge } from "@/components/status-badge";
import { loadClub, loadMyMembership } from "@/lib/club-data";
import { ROLE_SUMMARIES } from "@/lib/labels";
import { requireSession } from "@/lib/session";

export default async function ClubLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { user } = await requireSession();
  const { slug } = await params;
  const club = await loadClub(slug);
  const membership = await loadMyMembership(user.id, club.id);

  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
        <div className="flex min-w-0 flex-col gap-1.5">
          <Link
            href="/clubs"
            className="inline-flex w-fit items-center gap-1.5 py-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <span aria-hidden>←</span>
            Volver a clubes
          </Link>
          <h1 className="min-w-0 text-2xl break-words sm:text-[1.75rem] sm:leading-tight">{club.name}</h1>
        </div>
        {/* What the viewer can do here, said once, so hidden controls never read as missing ones. */}
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground sm:justify-end">
          {membership ? (
            <>
              <span>Tu rol</span>
              <RoleBadge role={membership.role} />
              {membership.status === "active" ? (
                <span className="text-foreground">{ROLE_SUMMARIES[membership.role]}.</span>
              ) : (
                <StatusBadge status={membership.status} />
              )}
              <Link
                href={`/clubs/${club.slug}/roles`}
                className="rounded-sm underline decoration-border underline-offset-4 transition-colors hover:text-foreground hover:decoration-foreground"
              >
                Ver permisos
              </Link>
            </>
          ) : (
            <span>No eres miembro de este club</span>
          )}
        </div>
      </header>
      {children}
    </div>
  );
}
