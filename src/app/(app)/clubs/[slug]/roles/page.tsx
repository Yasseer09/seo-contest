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
        <h2 id="roles-heading" className="text-base">
          Qué puede hacer cada rol
        </h2>
        <p className="text-sm text-muted-foreground">
          Los permisos se comprueban en el servidor en cada acción.
          {myRole ? " Tu columna aparece marcada." : ""}
        </p>
      </div>
      <div className="overflow-hidden rounded-xl border bg-card">
        <Table className="table-fixed">
          <TableHeader className="bg-muted/70">
            <TableRow className="hover:bg-transparent">
              <TableHead className="h-auto w-[44%] py-3 pl-4 align-bottom text-xs text-muted-foreground md:w-auto">
                Permiso
              </TableHead>
              {matrix.map(({ role }) => (
                <TableHead
                  key={role}
                  scope="col"
                  className={cn(
                    "h-auto py-3 text-center align-bottom whitespace-normal md:w-[22%] md:text-left",
                    role === myRole && "bg-accent",
                  )}
                >
                  <span className="flex flex-col items-center gap-1.5 md:items-start">
                    <span className="flex items-center gap-2">
                      <RoleBadge role={role} />
                      {role === myRole ? <span className="text-xs font-medium text-foreground">Tu rol</span> : null}
                    </span>
                    <span className="hidden text-xs font-normal text-muted-foreground md:block">
                      {ROLE_SUMMARIES[role]}
                    </span>
                  </span>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {PERMISSION_ORDER.map((permission) => (
              <TableRow key={permission}>
                <TableCell className="py-3 pl-4 whitespace-normal">
                  <span className="flex flex-col gap-0.5">
                    <span className="text-foreground">{PERMISSION_DESCRIPTIONS[permission]}</span>
                    <code className="font-mono text-xs text-muted-foreground">{permission}</code>
                  </span>
                </TableCell>
                {matrix.map(({ role, permissions }) => {
                  const granted = permissions.includes(permission);
                  return (
                    <TableCell key={role} className={cn("text-center md:text-left", role === myRole && "bg-accent")}>
                      {granted ? (
                        <span className="inline-flex items-center gap-1.5 text-foreground">
                          <CheckIcon aria-hidden className="size-4" />
                          <span className="hidden text-xs md:inline">Sí</span>
                          <span className="sr-only md:hidden">Sí</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                          <MinusIcon aria-hidden className="size-4" />
                          <span className="hidden text-xs md:inline">No</span>
                          <span className="sr-only md:hidden">No</span>
                        </span>
                      )}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <dl className="flex flex-col gap-3 md:hidden">
        {matrix.map(({ role }) => (
          <div key={role} className="flex items-start gap-3 text-sm">
            <dt className="w-20 shrink-0">
              <RoleBadge role={role} />
            </dt>
            <dd className="text-muted-foreground">{ROLE_SUMMARIES[role]}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
