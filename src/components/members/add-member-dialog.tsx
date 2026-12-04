"use client";

import { LoaderIcon, UserPlusIcon } from "lucide-react";
import { useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { addMemberAction } from "@/app/(app)/clubs/[slug]/actions";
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

export function AddMemberDialog({ slug, clubName, allowed }: { slug: string; clubName: string; allowed: boolean }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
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

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      const result = await addMemberAction(slug, email);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(result.message);
      setEmail("");
      setOpen(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="h-9 font-mono">
          <UserPlusIcon data-icon="inline-start" />
          Añadir miembro
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={onSubmit} className="flex flex-col gap-6">
          <DialogHeader>
            <DialogTitle>Añadir miembro a {clubName}</DialogTitle>
            <DialogDescription>
              Entra como MEMBER activo. Si necesita otro rol, cámbialo después desde la tabla.
            </DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="member-email">Email de su cuenta SEA</FieldLabel>
              <Input
                id="member-email"
                type="email"
                inputMode="email"
                autoComplete="off"
                spellCheck={false}
                required
                maxLength={254}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="nombre@sea.example"
              />
              <FieldDescription>La persona tiene que tener ya una cuenta en la plataforma.</FieldDescription>
            </Field>
          </FieldGroup>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancelar
              </Button>
            </DialogClose>
            <Button type="submit" disabled={pending || !email.trim()}>
              {pending ? <LoaderIcon data-icon="inline-start" className="animate-spin" /> : null}
              Añadir
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
