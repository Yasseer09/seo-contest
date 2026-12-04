"use client";

import { CheckIcon, CopyIcon, LoaderIcon, MailPlusIcon, UserPlusIcon } from "lucide-react";
import { useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { addMemberAction, inviteMemberAction } from "@/app/(app)/clubs/[slug]/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PermissionGate } from "./permission-gate";

type Step = { kind: "add" } | { kind: "no-account" } | { kind: "invited"; link: string; expiresAt: string };

const expiryFormat = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", timeZone: "Europe/Madrid" });

export function AddMemberDialog({ slug, clubName, allowed }: { slug: string; clubName: string; allowed: boolean }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [step, setStep] = useState<Step>({ kind: "add" });
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!allowed) {
    return (
      <PermissionGate label="Añadir miembro" missing="members.create">
        <Button disabled className="h-9 font-mono">
          <UserPlusIcon data-icon="inline-start" />
          Añadir miembro
        </Button>
      </PermissionGate>
    );
  }

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (!next) {
      setEmail("");
      setStep({ kind: "add" });
      setCopied(false);
    }
  }

  function onEmailChange(value: string) {
    setEmail(value);
    if (step.kind !== "add") {
      setStep({ kind: "add" });
      setCopied(false);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step.kind !== "add") return;
    startTransition(async () => {
      const result = await addMemberAction(slug, email);
      if (result.ok) {
        toast.success(result.message);
        onOpenChange(false);
        return;
      }
      if (result.code === "NOT_FOUND") {
        setStep({ kind: "no-account" });
        return;
      }
      toast.error(result.error);
    });
  }

  function invite() {
    startTransition(async () => {
      const result = await inviteMemberAction(slug, email);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setStep({ kind: "invited", link: result.link, expiresAt: result.expiresAt });
    });
  }

  async function copyLink(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      toast.success("Enlace copiado");
    } catch {
      toast.error("No se ha podido copiar. Selecciona el enlace y cópialo a mano.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button className="h-9 font-mono">
          <UserPlusIcon data-icon="inline-start" />
          Añadir miembro
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={onSubmit} className="flex flex-col gap-6">
          <DialogHeader>
            <DialogTitle>{step.kind === "invited" ? "Invitación creada" : `Añadir miembro a ${clubName}`}</DialogTitle>
            <DialogDescription>
              {step.kind === "invited"
                ? "Comparte el enlace con esa persona. Solo podrá aceptarlo con una cuenta verificada con este email."
                : "Entra como MEMBER activo. Si necesita otro rol, cámbialo después desde la tabla."}
            </DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="member-email">Email</FieldLabel>
              <Input
                id="member-email"
                type="email"
                inputMode="email"
                autoComplete="off"
                spellCheck={false}
                required
                maxLength={254}
                value={email}
                onChange={(event) => onEmailChange(event.target.value)}
                placeholder="nombre@ejemplo.com"
              />
              {step.kind === "add" ? (
                <FieldDescription>Si aún no tiene cuenta SEA, podrás invitarle a este club.</FieldDescription>
              ) : null}
            </Field>
          </FieldGroup>

          <div aria-live="polite" className="flex flex-col gap-3">
            {step.kind === "no-account" ? (
              <Alert>
                <MailPlusIcon />
                <AlertDescription className="flex flex-col gap-3">
                  <span>No hay ninguna cuenta SEA con este email. Puedes invitarle a {clubName} como MEMBER.</span>
                  <Button type="button" onClick={invite} disabled={pending} className="w-fit">
                    {pending ? <LoaderIcon data-icon="inline-start" className="animate-spin" /> : <MailPlusIcon data-icon="inline-start" />}
                    Invitar a este club
                  </Button>
                </AlertDescription>
              </Alert>
            ) : null}
            {step.kind === "invited" ? (
              <Field>
                <FieldLabel htmlFor="invitation-link">Enlace de invitación</FieldLabel>
                <div className="flex gap-2">
                  <Input
                    id="invitation-link"
                    readOnly
                    value={step.link}
                    onFocus={(event) => event.currentTarget.select()}
                    className="font-mono text-xs"
                  />
                  <Button type="button" variant="outline" onClick={() => copyLink(step.link)}>
                    {copied ? <CheckIcon data-icon="inline-start" /> : <CopyIcon data-icon="inline-start" />}
                    {copied ? "Copiado" : "Copiar enlace de invitación"}
                  </Button>
                </div>
                <FieldDescription>Caduca el {expiryFormat.format(new Date(step.expiresAt))}.</FieldDescription>
              </Field>
            ) : null}
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                {step.kind === "invited" ? "Hecho" : "Cancelar"}
              </Button>
            </DialogClose>
            {step.kind === "add" ? (
              <Button type="submit" disabled={pending || !email.trim()}>
                {pending ? <LoaderIcon data-icon="inline-start" className="animate-spin" /> : null}
                Añadir
              </Button>
            ) : null}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
