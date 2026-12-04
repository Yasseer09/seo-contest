import { CheckIcon, MinusIcon } from "lucide-react";
import type { Metadata } from "next";
import { RoleBadge } from "@/components/role-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getRoleMatrix, PERMISSION_DESCRIPTIONS } from "@/members";
import { loadClub, loadMyMembership } from "@/lib/club-data";
import { getDb } from "@/lib/db";
import { PERMISSION_ORDER, ROLE_SUMMARIES } from "@/lib/labels";
import { requireSession } from "@/lib/session";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Roles y permisos" };

export default async function RolesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { user } = await requireSession();
  const { slug } = await params;
  const club = await loadClub(slug);
  const [matrix, membership] = await Promise.all([getRoleMatrix(await getDb()), loadMyMembership(user.id, club.id)]);
  const myRole = membership?.status === "active" ? membership.role : null;

  return (
    <section aria-labelledby="roles-heading" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id="roles-heading" className="text-xl">
          Qué puede hacer cada rol
        </h2>
        <p className="text-sm text-muted-foreground">
          Los permisos se comprueban en el servidor en cada acción.
          {myRole ? " Tu columna está resaltada." : ""}
        </p>
      </div>
      <div className="border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="min-w-[14rem] pl-4">Permiso</TableHead>
              {matrix.map(({ role }) => (
                <TableHead
                  key={role}
                  scope="col"
                  className={cn("w-28 text-center", role === myRole && "bg-brand/10")}
                  aria-label={role === myRole ? `${role}, tu rol` : role}
                >
                  <div className="flex flex-col items-center gap-1 py-2">
                    <RoleBadge role={role} />
                    {role === myRole ? <span className="font-mono text-[0.7rem] text-foreground">tu rol</span> : null}
                  </div>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {PERMISSION_ORDER.map((permission) => (
              <TableRow key={permission}>
                <TableCell className="py-3 pl-4 whitespace-normal">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-foreground">{PERMISSION_DESCRIPTIONS[permission]}</span>
                    <code className="font-mono text-xs text-muted-foreground">{permission}</code>
                  </div>
                </TableCell>
                {matrix.map(({ role, permissions }) => {
                  const granted = permissions.includes(permission);
                  return (
                    <TableCell key={role} className={cn("text-center", role === myRole && "bg-brand/10")}>
                      {granted ? (
                        <CheckIcon aria-label="Sí" className="mx-auto size-4 text-foreground" />
                      ) : (
                        <MinusIcon aria-label="No" className="mx-auto size-4 text-muted-foreground/60" />
                      )}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <dl className="grid gap-px border bg-border sm:grid-cols-3">
        {matrix.map(({ role }) => (
          <div key={role} className="flex flex-col gap-1.5 bg-card p-4">
            <dt>
              <RoleBadge role={role} />
            </dt>
            <dd className="text-sm text-muted-foreground">{ROLE_SUMMARIES[role]}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
