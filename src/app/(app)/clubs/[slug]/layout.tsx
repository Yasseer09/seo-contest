import Link from "next/link";
import type { ReactNode } from "react";
import { ClubNav } from "@/components/clubs/club-nav";
import { RoleBadge } from "@/components/role-badge";
import { StatusBadge } from "@/components/status-badge";
import { loadClub, loadMyMembership, loadPermissions } from "@/lib/club-data";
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
  const [membership, permissions] = await Promise.all([
    loadMyMembership(user.id, club.id),
    loadPermissions(user.id, club.id),
  ]);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-2">
            <Link
              href="/clubs"
              className="inline-flex w-fit items-center gap-1.5 py-1 font-mono text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <span aria-hidden>←</span>
              Volver a clubes
            </Link>
            <h1 className="text-3xl break-words sm:text-4xl">{club.name}</h1>
          </div>
          {membership ? (
            <div className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">Tu rol</span>
              <RoleBadge role={membership.role} />
              {membership.status === "active" ? null : <StatusBadge status={membership.status} />}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No eres miembro de este club</p>
          )}
        </div>
        <ClubNav slug={club.slug} canSeeActivity={permissions.includes("club.manage")} />
      </div>
      {children}
    </div>
  );
}
