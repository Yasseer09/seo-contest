"use client";

import { CheckIcon, RotateCcwIcon, Trash2Icon, UserMinusIcon, XIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  approveMemberAction,
  assignRoleAction,
  reactivateMemberAction,
  removeMemberAction,
} from "@/app/(app)/clubs/[slug]/actions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { MemberSummary, PermissionName, RoleName } from "@/members";
import { ROLE_ORDER } from "@/lib/labels";
import { PermissionGate } from "./permission-gate";

type ActionResult = { ok: true; message: string } | { ok: false; error: string };

interface MemberActionsProps {
  slug: string;
  member: MemberSummary;
  permissions: PermissionName[];
}

function useMemberAction() {
  const [pending, startTransition] = useTransition();
  function run(action: () => Promise<ActionResult>, onDone?: () => void) {
    startTransition(async () => {
      const result = await action();
      if (result.ok) toast.success(result.message);
      else toast.error(result.error);
      onDone?.();
    });
  }
  return { pending, run };
}

export function RoleSelect({ slug, member, permissions }: MemberActionsProps) {
  const { pending, run } = useMemberAction();
  const missing = permissions.includes("roles.assign") ? undefined : "roles.assign";

  const select = (
    <Select
      value={member.role}
      disabled={Boolean(missing) || pending}
      onValueChange={(role) => run(() => assignRoleAction(slug, member.userId, role as RoleName))}
    >
      <SelectTrigger size="sm" className="w-[7.75rem] font-mono text-xs" aria-label={`Rol de ${member.name}`}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {ROLE_ORDER.map((role) => (
            <SelectItem key={role} value={role} className="font-mono text-xs">
              {role}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );

  return missing ? (
    <PermissionGate label="Cambiar rol" missing={missing}>
      {select}
    </PermissionGate>
  ) : (
    select
  );
}

type Confirmation = "deactivate" | "delete" | "reject" | null;

const CONFIRM_COPY: Record<Exclude<Confirmation, null>, { title: string; body: string; action: string }> = {
  deactivate: {
    title: "¿Dar de baja a {name}?",
    body: "Dejará de tener acceso al club. Su historial se conserva y podrás reactivarlo cuando quieras.",
    action: "Dar de baja",
  },
  delete: {
    title: "¿Eliminar a {name} del club?",
    body: "Se borra su membresía. La cuenta SEA y el registro de actividad se conservan.",
    action: "Eliminar",
  },
  reject: {
    title: "¿Rechazar la solicitud de {name}?",
    body: "La solicitud se borra. Podrá volver a pedir acceso más adelante.",
    action: "Rechazar",
  },
};

export function MemberActions({ slug, member, permissions }: MemberActionsProps) {
  const { pending, run } = useMemberAction();
  const [confirmation, setConfirmation] = useState<Confirmation>(null);

  const can = (permission: PermissionName) => permissions.includes(permission);
  // Approving or reactivating someone above MEMBER also needs roles.assign.
  const statusChangeMissing: PermissionName | undefined = !can("members.update")
    ? "members.update"
    : member.role !== "MEMBER" && !can("roles.assign")
      ? "roles.assign"
      : undefined;
  const removeMissing: PermissionName | undefined = can("members.delete") ? undefined : "members.delete";

  function confirm() {
    if (!confirmation) return;
    const mode = confirmation === "deactivate" ? "deactivate" : "delete";
    run(() => removeMemberAction(slug, member.userId, mode), () => setConfirmation(null));
  }

  const copy = confirmation ? CONFIRM_COPY[confirmation] : null;

  return (
    <div className="flex items-center justify-end gap-1">
      {member.status === "pending" ? (
        <>
          <PermissionGate label="Aprobar solicitud" missing={statusChangeMissing}>
            <Button
              size="sm"
              variant="outline"
              disabled={Boolean(statusChangeMissing) || pending}
              onClick={() => run(() => approveMemberAction(slug, member.userId))}
            >
              <CheckIcon data-icon="inline-start" />
              Aprobar
            </Button>
          </PermissionGate>
          <PermissionGate label="Rechazar solicitud" missing={removeMissing}>
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label={`Rechazar la solicitud de ${member.name}`}
              disabled={Boolean(removeMissing) || pending}
              onClick={() => setConfirmation("reject")}
            >
              <XIcon />
            </Button>
          </PermissionGate>
        </>
      ) : null}

      {member.status === "inactive" ? (
        <PermissionGate label="Reactivar" missing={statusChangeMissing}>
          <Button
            size="sm"
            variant="outline"
            disabled={Boolean(statusChangeMissing) || pending}
            onClick={() => run(() => reactivateMemberAction(slug, member.userId))}
          >
            <RotateCcwIcon data-icon="inline-start" />
            Reactivar
          </Button>
        </PermissionGate>
      ) : null}

      {member.status === "active" ? (
        <PermissionGate label="Dar de baja" missing={removeMissing}>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={`Dar de baja a ${member.name}`}
            disabled={Boolean(removeMissing) || pending}
            onClick={() => setConfirmation("deactivate")}
          >
            <UserMinusIcon />
          </Button>
        </PermissionGate>
      ) : null}

      {member.status !== "pending" ? (
        <PermissionGate label="Eliminar del club" missing={removeMissing}>
          <Button
            size="icon-sm"
            variant="ghost"
            className="hover:text-destructive"
            aria-label={`Eliminar a ${member.name} del club`}
            disabled={Boolean(removeMissing) || pending}
            onClick={() => setConfirmation("delete")}
          >
            <Trash2Icon />
          </Button>
        </PermissionGate>
      ) : null}

      <AlertDialog open={confirmation !== null} onOpenChange={(open) => (open ? null : setConfirmation(null))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{copy?.title.replace("{name}", member.name)}</AlertDialogTitle>
            <AlertDialogDescription>{copy?.body}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              variant={confirmation === "deactivate" ? "default" : "destructive"}
              disabled={pending}
              onClick={(event) => {
                event.preventDefault();
                confirm();
              }}
            >
              {copy?.action}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
