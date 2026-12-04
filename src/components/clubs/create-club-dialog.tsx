"use client";

import { LoaderIcon, PlusIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { createClubAction } from "@/app/(app)/clubs/actions";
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

function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function CreateClubDialog({ variant = "default" }: { variant?: "default" | "outline" }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      const result = await createClubAction({ name, slug });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(result.message);
      setOpen(false);
      setName("");
      setSlug("");
      setSlugEdited(false);
      if (result.slug) router.push(`/clubs/${result.slug}`);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={variant} className="h-10 md:h-9">
          <PlusIcon data-icon="inline-start" aria-hidden />
          Crear club
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={onSubmit} className="flex flex-col gap-6">
          <DialogHeader>
            <DialogTitle>Crear club</DialogTitle>
            <DialogDescription>Serás su primer ADMIN. Después podrás añadir miembros y asignar roles.</DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="club-name">Nombre</FieldLabel>
              <Input
                id="club-name"
                value={name}
                required
                minLength={2}
                maxLength={120}
                autoComplete="off"
                placeholder="Club de Fintech"
                onChange={(event) => {
                  setName(event.target.value);
                  if (!slugEdited) setSlug(slugify(event.target.value));
                }}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="club-slug">Slug</FieldLabel>
              <Input
                id="club-slug"
                value={slug}
                required
                maxLength={60}
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                autoComplete="off"
                spellCheck={false}
                className="font-mono"
                placeholder="fintech"
                aria-describedby="club-slug-help"
                onChange={(event) => {
                  setSlugEdited(true);
                  setSlug(event.target.value);
                }}
              />
              <FieldDescription id="club-slug-help">
                Aparece en la dirección: /clubs/{slug || "fintech"}. Minúsculas, números y guiones.
              </FieldDescription>
            </Field>
          </FieldGroup>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancelar
              </Button>
            </DialogClose>
            <Button type="submit" disabled={pending || !name.trim() || !slug}>
              {pending ? <LoaderIcon data-icon="inline-start" className="animate-spin" /> : null}
              Crear club
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
