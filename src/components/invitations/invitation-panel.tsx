"use client";

import { CircleAlertIcon, LoaderIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { acceptInvitationAction } from "@/app/invitacion/[token]/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { authClient } from "@/lib/auth-client";

const AUTH_ERRORS: Record<string, string> = {
  INVITATION_REQUIRED: "Esta invitación ya no está activa. Pide una nueva a quien te invitó.",
  USER_ALREADY_EXISTS: "Ya hay una cuenta con este email. Usa «Ya tengo cuenta».",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Ya hay una cuenta con este email. Usa «Ya tengo cuenta».",
  PASSWORD_TOO_SHORT: "La contraseña necesita al menos 8 caracteres.",
  INVALID_EMAIL_OR_PASSWORD: "La contraseña no es correcta.",
  ACCOUNT_INACTIVE: "Esta cuenta está desactivada.",
};

function authError(error: { code?: string; message?: string } | null): string {
  return (error?.code && AUTH_ERRORS[error.code]) || "No hemos podido continuar. Inténtalo de nuevo.";
}

/** Sign-up or sign-in for the invited email; the email itself can't be changed here. */
export function InvitationAuthForm({ token, email }: { token: string; email: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function signUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError(null);
    startTransition(async () => {
      const { error: failure } = await authClient.signUp.email({
        email,
        name: String(data.get("name") ?? "").trim(),
        password: String(data.get("password") ?? ""),
        callbackURL: `/invitacion/${token}`,
      });
      if (failure) setError(authError(failure));
      else router.refresh();
    });
  }

  function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError(null);
    startTransition(async () => {
      const { error: failure } = await authClient.signIn.email({ email, password: String(data.get("password") ?? "") });
      if (failure) setError(authError(failure));
      else router.refresh();
    });
  }

  const emailField = (id: string) => (
    <Field>
      <FieldLabel htmlFor={id}>Email</FieldLabel>
      <Input id={id} type="email" value={email} readOnly autoComplete="username" />
      <FieldDescription>La invitación es para este email.</FieldDescription>
    </Field>
  );

  return (
    <div className="flex flex-col gap-4">
      <Tabs defaultValue="signup" onValueChange={() => setError(null)}>
        <TabsList className="w-full">
          <TabsTrigger value="signup">Crear cuenta</TabsTrigger>
          <TabsTrigger value="signin">Ya tengo cuenta</TabsTrigger>
        </TabsList>
        <TabsContent value="signup">
          <form onSubmit={signUp} className="flex flex-col gap-5 pt-4">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="invite-name">Nombre y apellidos</FieldLabel>
                <Input id="invite-name" name="name" required maxLength={120} autoComplete="name" />
              </Field>
              {emailField("invite-email-signup")}
              <Field>
                <FieldLabel htmlFor="invite-password">Contraseña</FieldLabel>
                <Input id="invite-password" name="password" type="password" required minLength={8} autoComplete="new-password" />
                <FieldDescription>Al menos 8 caracteres.</FieldDescription>
              </Field>
            </FieldGroup>
            <Button type="submit" disabled={pending}>
              {pending ? <LoaderIcon data-icon="inline-start" className="animate-spin" /> : null}
              Crear cuenta
            </Button>
          </form>
        </TabsContent>
        <TabsContent value="signin">
          <form onSubmit={signIn} className="flex flex-col gap-5 pt-4">
            <FieldGroup>
              {emailField("invite-email-signin")}
              <Field>
                <FieldLabel htmlFor="invite-current-password">Contraseña</FieldLabel>
                <Input id="invite-current-password" name="password" type="password" required autoComplete="current-password" />
              </Field>
            </FieldGroup>
            <Button type="submit" disabled={pending}>
              {pending ? <LoaderIcon data-icon="inline-start" className="animate-spin" /> : null}
              Entrar
            </Button>
          </form>
        </TabsContent>
      </Tabs>
      <div aria-live="polite">
        {error ? (
          <Alert variant="destructive">
            <CircleAlertIcon />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
      </div>
    </div>
  );
}

export function SwitchAccountButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="outline"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await authClient.signOut();
          router.refresh();
        })
      }
    >
      Cerrar sesión y usar otra cuenta
    </Button>
  );
}

export function ResendVerificationButton({ email, token }: { email: string; token: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="outline"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const { error } = await authClient.sendVerificationEmail({ email, callbackURL: `/invitacion/${token}` });
          if (error) toast.error("No hemos podido enviar el enlace. Inténtalo de nuevo en unos minutos.");
          else toast.success("Te hemos enviado otro enlace de verificación.");
        })
      }
    >
      Reenviar el enlace de verificación
    </Button>
  );
}

export function AcceptInvitationButton({ token, clubName }: { token: string; clubName: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      size="lg"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await acceptInvitationAction(token);
          if (result && !result.ok) toast.error(result.error);
        })
      }
    >
      {pending ? <LoaderIcon data-icon="inline-start" className="animate-spin" /> : null}
      Unirme a {clubName}
    </Button>
  );
}
