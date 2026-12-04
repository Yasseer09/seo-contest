"use client";

import { CircleAlertIcon, LinkIcon, LoaderIcon, LockIcon, MailIcon, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useState, type ComponentProps, type FormEvent, type ReactNode } from "react";
import { signInAction, type SignInState } from "@/app/login/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Mode = "signin" | "invite";

const PANEL: Record<Mode, { title: string; body: string; action: string }> = {
  signin: {
    title: "¿Te han invitado?",
    body: "Las cuentas se crean desde la invitación de tu club. Si tienes el enlace, empieza por ahí.",
    action: "Tengo una invitación",
  },
  invite: {
    title: "¡Hola de nuevo!",
    body: "Si ya tienes cuenta, entra para ver los miembros y los roles de tus clubes.",
    action: "Iniciar sesión",
  },
};

/** An invitation link ends with its 43-character token; a bare token is accepted too. */
const TOKEN_AT_END = /([A-Za-z0-9_-]{43})\/?$/;

export function LoginScreen() {
  const [mode, setMode] = useState<Mode>("signin");
  const panel = PANEL[mode];

  return (
    <div className="grid w-full max-w-4xl overflow-hidden rounded-[1.25rem] border bg-card shadow-xl shadow-black/5 md:min-h-[34rem] md:grid-cols-[5fr_7fr] dark:shadow-black/40">
      <aside className="relative isolate flex flex-col justify-between gap-8 overflow-hidden bg-[#161d26] p-7 text-white sm:p-10 dark:bg-[#0b1016]">
        <Shapes />
        <p className="flex items-center gap-2.5 text-sm">
          <span aria-hidden className="grid size-8 place-items-center rounded-[0.4rem] bg-brand font-mono font-semibold text-[#161d26]">
            S
          </span>
          <span className="font-mono font-semibold tracking-wide">SEA</span>
          <span className="text-white/60">Miembros y roles</span>
        </p>
        <div className="flex flex-col items-start gap-4">
          <h2 className="font-sans text-2xl font-bold tracking-tight sm:text-4xl">{panel.title}</h2>
          <p className="max-w-xs text-sm leading-relaxed text-white/75">{panel.body}</p>
          <button
            type="button"
            onClick={() => setMode(mode === "signin" ? "invite" : "signin")}
            className="mt-2 h-11 cursor-pointer rounded-full border border-white/70 px-8 text-sm font-semibold transition-colors hover:bg-white/10 active:bg-white/15"
          >
            {panel.action}
          </button>
        </div>
      </aside>

      <section className="flex items-center justify-center p-7 sm:p-12">
        {mode === "signin" ? <SignInForm /> : <InvitationForm />}
      </section>
    </div>
  );
}

/** Decoration only: echoes the brand geometry on the ink panel. */
function Shapes() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
      <div className="absolute top-16 right-14 hidden size-14 rotate-[18deg] rounded-[0.6rem] bg-white/10 sm:block" />
      <div className="absolute top-[24%] -left-8 hidden size-24 bg-brand/85 [clip-path:polygon(0_50%,100%_0,100%_100%)] md:block" />
      <div className="absolute -bottom-28 -left-24 size-72 rounded-full bg-white/[0.07]" />
      <div className="absolute right-0 bottom-32 hidden size-16 bg-white/10 [clip-path:polygon(100%_0,100%_100%,0_50%)] md:block" />
    </div>
  );
}

function FormHeader({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <h1 className="font-sans text-3xl font-bold tracking-tight text-brand-text sm:text-4xl">{title}</h1>
      <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">{children}</p>
    </div>
  );
}

function IconField({
  id,
  label,
  icon: Icon,
  invalid,
  ...input
}: { id: string; label: string; icon: LucideIcon; invalid?: boolean } & ComponentProps<"input">) {
  return (
    <div className="flex flex-col gap-1.5 text-left">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <Icon aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id={id}
          aria-invalid={invalid ? true : undefined}
          className="h-11 rounded-[0.625rem] border-transparent bg-muted pl-10 dark:bg-input/30"
          {...input}
        />
      </div>
    </div>
  );
}

function PillButton({ pending, children }: { pending: boolean; children: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className={cn(
        "inline-flex h-11 cursor-pointer items-center justify-center gap-2 self-center rounded-full px-12 text-sm font-semibold transition-colors",
        "bg-brand-text text-white hover:bg-brand-text/90 dark:bg-brand dark:text-brand-foreground dark:hover:bg-brand/90",
        "disabled:cursor-not-allowed disabled:opacity-70",
      )}
    >
      {pending ? <LoaderIcon aria-hidden className="size-4 animate-spin" /> : null}
      {children}
    </button>
  );
}

function ErrorMessage({ message }: { message?: string | null }) {
  return (
    <div aria-live="polite" className="text-left">
      {message ? (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}

function SignInForm() {
  const [state, formAction, pending] = useActionState<SignInState, FormData>(signInAction, {});
  const [email, setEmail] = useState(state.email ?? "");

  return (
    <form action={formAction} noValidate className="flex w-full max-w-sm flex-col gap-7">
      <FormHeader title="Iniciar sesión">Entra con el email y la contraseña de tu cuenta SEA.</FormHeader>
      <div className="flex flex-col gap-4">
        <IconField
          id="email"
          name="email"
          label="Email"
          icon={MailIcon}
          type="email"
          inputMode="email"
          autoComplete="username"
          spellCheck={false}
          required
          autoFocus
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          invalid={Boolean(state.error)}
        />
        <IconField
          id="password"
          name="password"
          label="Contraseña"
          icon={LockIcon}
          type="password"
          autoComplete="current-password"
          required
          invalid={Boolean(state.error)}
        />
      </div>
      <ErrorMessage message={state.error} />
      <PillButton pending={pending}>{pending ? "Entrando…" : "Entrar"}</PillButton>
    </form>
  );
}

function InvitationForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get("invitation") ?? "").trim();
    const token = value.match(TOKEN_AT_END)?.[1];
    if (!token) {
      setError("Pega el enlace completo que recibiste con la invitación.");
      return;
    }
    setError(null);
    setPending(true);
    router.push(`/invitacion/${token}`);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex w-full max-w-sm flex-col gap-7">
      <FormHeader title="Crear tu cuenta">
        Las cuentas se crean desde la invitación de un club. Pega aquí el enlace que te enviaron.
      </FormHeader>
      <IconField
        id="invitation"
        name="invitation"
        label="Enlace de invitación"
        icon={LinkIcon}
        type="text"
        inputMode="url"
        autoComplete="off"
        spellCheck={false}
        placeholder="https://…/invitacion/…"
        autoFocus
        invalid={Boolean(error)}
      />
      <ErrorMessage message={error} />
      <PillButton pending={pending}>Continuar</PillButton>
      <p className="text-center text-xs text-muted-foreground">¿No tienes invitación? Pídesela a quien gestiona tu club.</p>
    </form>
  );
}
