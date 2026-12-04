"use client";

import { ArrowRightIcon, CircleAlertIcon, LoaderIcon } from "lucide-react";
import { useActionState, useRef, useState } from "react";
import { signInAction, type SignInState } from "@/app/login/actions";
import { RoleBadge } from "@/components/role-badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { MembershipStatus, RoleName } from "@/members";
import { cn } from "@/lib/utils";

export interface DemoAccount {
  name: string;
  email: string;
  canSignIn: boolean;
  memberships: { club: string; role: RoleName; status: MembershipStatus }[];
}

interface LoginFormProps {
  demo?: { password: string; accounts: DemoAccount[] };
}

export function LoginForm({ demo }: LoginFormProps) {
  const [state, formAction, pending] = useActionState<SignInState, FormData>(signInAction, {});
  const [email, setEmail] = useState(state.email ?? "");
  const [password, setPassword] = useState("");
  const submitRef = useRef<HTMLButtonElement>(null);

  function fillDemoAccount(account: DemoAccount) {
    if (!demo) return;
    setEmail(account.email);
    setPassword(demo.password);
    submitRef.current?.focus();
  }

  return (
    <div className="flex flex-col gap-8">
      <form action={formAction} className="flex flex-col gap-5" noValidate>
        <FieldGroup>
          <Field data-invalid={state.error ? true : undefined}>
            <FieldLabel htmlFor="email">Email</FieldLabel>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              inputMode="email"
              spellCheck={false}
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={state.error ? true : undefined}
              placeholder="nombre@sea.example"
            />
          </Field>
          <Field data-invalid={state.error ? true : undefined}>
            <FieldLabel htmlFor="password">Contraseña</FieldLabel>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-invalid={state.error ? true : undefined}
            />
          </Field>
        </FieldGroup>
        <div aria-live="polite">
          {state.error ? (
            <Alert variant="destructive">
              <CircleAlertIcon />
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
          ) : null}
        </div>
        <Button ref={submitRef} type="submit" size="lg" className="h-11 font-mono" disabled={pending}>
          {pending ? <LoaderIcon data-icon="inline-start" className="animate-spin" /> : null}
          {pending ? "Entrando…" : "Entrar"}
          {pending ? null : <ArrowRightIcon data-icon="inline-end" />}
        </Button>
      </form>

      {demo ? (
        <section aria-labelledby="demo-heading" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 id="demo-heading" className="text-sm">
              Cuentas de demostración
            </h2>
            <p className="font-mono text-xs text-muted-foreground">
              Contraseña: <span className="text-foreground select-all">{demo.password}</span>
            </p>
          </div>
          <ul className="flex flex-col border">
            {demo.accounts.map((account) => (
              <li key={account.email} className="border-b last:border-b-0">
                <button
                  type="button"
                  onClick={() => fillDemoAccount(account)}
                  aria-label={`Usar la cuenta de ${account.name}`}
                  className={cn(
                    "flex w-full flex-col gap-1.5 px-3 py-2.5 text-left transition-colors hover:bg-accent focus-visible:bg-accent sm:flex-row sm:items-center sm:justify-between",
                    email === account.email && "bg-accent",
                  )}
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-medium">{account.name}</span>
                    <span className="truncate font-mono text-xs text-muted-foreground">{account.email}</span>
                  </span>
                  <span className="flex flex-wrap gap-1.5 sm:justify-end">
                    {account.canSignIn ? null : (
                      <span className="text-xs text-destructive">Cuenta desactivada</span>
                    )}
                    {account.memberships.map((membership) => (
                      <span key={membership.club} className="flex items-center gap-1 text-xs text-muted-foreground">
                        <RoleBadge role={membership.role} />
                        <span>
                          {membership.club}
                          {membership.status === "active" ? "" : membership.status === "pending" ? " (pendiente)" : " (inactivo)"}
                        </span>
                      </span>
                    ))}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
