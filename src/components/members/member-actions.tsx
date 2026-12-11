"use client";

import { CheckIcon, RotateCcwIcon, Trash2Icon, UserMinusIcon, XIcon } from "lucide-react";
import { type ReactElement, useState, useTransition } from "react";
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
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { MemberSummary, RoleName } from "@/members";
import { ROLE_ORDER } from "@/lib/labels";
import type { MemberAction } from "@/lib/member-controls";

type ActionResult = { ok: true; message: string } | { ok: false; error: string };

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

/** Rendered only for viewers with roles.assign; everyone else sees the role as a label. */
export function RoleSelect({ slug, member }: { slug: string; member: MemberSummary }) {
  const { pending, run } = useMemberAction();
  return (
    <Select
      value={member.role}
      disabled={pending}
      onValueChange={(role) => run(() => assignRoleAction(slug, member.userId, role as RoleName))}
    >
      <SelectTrigger
        size="sm"
        className="h-11! w-[8rem] bg-card font-mono text-xs md:h-8! md:w-[7.25rem]"
        aria-label={`Rol de ${member.name}`}
      >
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
}

type Confirmation = Extract<MemberAction, "reject" | "deactivate" | "delete">;

const CONFIRM_COPY: Record<Confirmation, { title: string; body: string; action: string }> = {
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

function IconAction({ label, onClick, disabled, children }: {
  label: string;
  onClick: () => void;
  disabled: boolean;
  children: ReactElement;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          size="icon"
          variant="ghost"
          aria-label={label}
          disabled={disabled}
          onClick={onClick}
          className="size-11 text-muted-foreground hover:text-foreground md:size-8"
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/** The row actions the viewer may run on this person (see memberControls). Renders nothing when there are none. */
export function MemberActions({ slug, member, actions }: { slug: string; member: MemberSummary; actions: MemberAction[] }) {
  const { pending, run } = useMemberAction();
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

  if (actions.length === 0) return null;

  function confirm() {
    if (!confirmation) return;
    const mode = confirmation === "deactivate" ? "deactivate" : "delete";
    run(() => removeMemberAction(slug, member.userId, mode), () => setConfirmation(null));
  }

  const copy = confirmation ? CONFIRM_COPY[confirmation] : null;

  return (
    <div className="flex items-center justify-end gap-1">
      {actions.includes("approve") ? (
        <Button
          variant="outline"
          disabled={pending}
          aria-label={`Aprobar solicitud de ${member.name}`}
          onClick={() => run(() => approveMemberAction(slug, member.userId))}
          className="h-11 md:h-8"
        >
          <CheckIcon data-icon="inline-start" aria-hidden />
          Aprobar
        </Button>
      ) : null}
      {actions.includes("reject") ? (
        <IconAction label={`Rechazar la solicitud de ${member.name}`} disabled={pending} onClick={() => setConfirmation("reject")}>
          <XIcon aria-hidden />
        </IconAction>
      ) : null}
      {actions.includes("reactivate") ? (
        <Button
          variant="outline"
          disabled={pending}
          aria-label={`Reactivar a ${member.name}`}
          onClick={() => run(() => reactivateMemberAction(slug, member.userId))}
          className="h-11 md:h-8"
        >
          <RotateCcwIcon data-icon="inline-start" aria-hidden />
          Reactivar
        </Button>
      ) : null}
      {actions.includes("deactivate") ? (
        <IconAction label={`Dar de baja a ${member.name}`} disabled={pending} onClick={() => setConfirmation("deactivate")}>
          <UserMinusIcon aria-hidden />
        </IconAction>
      ) : null}
      {actions.includes("delete") ? (
        <IconAction label={`Eliminar a ${member.name} del club`} disabled={pending} onClick={() => setConfirmation("delete")}>
          <Trash2Icon aria-hidden />
        </IconAction>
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
