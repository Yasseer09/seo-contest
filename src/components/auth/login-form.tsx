"use client";

import { CircleAlertIcon, LoaderIcon } from "lucide-react";
import { useActionState } from "react";
import { signInAction, type SignInState } from "@/app/login/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export function LoginForm() {
  const [state, formAction, pending] = useActionState<SignInState, FormData>(signInAction, {});
  const invalid = state.error ? true : undefined;

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      <FieldGroup className="gap-4">
        <Field data-invalid={invalid}>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            inputMode="email"
            spellCheck={false}
            required
            // Keyed on the attempt so a failed sign-in keeps what was typed.
            key={state.email ?? ""}
            defaultValue={state.email ?? ""}
            aria-invalid={invalid}
            aria-describedby={state.error ? "login-error" : undefined}
            placeholder="nombre@ejemplo.com"
            className="h-10"
          />
        </Field>
        <Field data-invalid={invalid}>
          <FieldLabel htmlFor="password">Contraseña</FieldLabel>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            aria-invalid={invalid}
            aria-describedby={state.error ? "login-error" : undefined}
            className="h-10"
          />
        </Field>
      </FieldGroup>
      {/* Alert carries role="alert", so it is announced when it appears. */}
      {state.error ? (
        <Alert variant="destructive" id="login-error">
          <CircleAlertIcon aria-hidden />
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      ) : null}
      <Button type="submit" className="h-10 w-full" disabled={pending}>
        {pending ? <LoaderIcon data-icon="inline-start" aria-hidden className="animate-spin" /> : null}
        {pending ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  );
}
