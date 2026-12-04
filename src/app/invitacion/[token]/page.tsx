import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import type { ReactNode } from "react";
import {
  AcceptInvitationButton,
  InvitationAuthForm,
  ResendVerificationButton,
  SwitchAccountButton,
} from "@/components/invitations/invitation-panel";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { getInvitationPreview } from "@/members";
import { getDb } from "@/lib/db";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Invitación", robots: { index: false, follow: false } };

const dateFormat = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", timeZone: "Europe/Madrid" });

function Shell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/login" className="flex items-center gap-2.5 text-sm" aria-label="SEA · Miembros y roles, ir a entrar">
          <span aria-hidden className="grid size-8 place-items-center rounded-md bg-brand font-semibold text-brand-foreground">
            S
          </span>
          <span className="font-semibold">SEA</span>
          <span aria-hidden className="hidden text-muted-foreground sm:inline">
            Miembros y roles
          </span>
        </Link>
        <ThemeToggle />
      </header>
      <main className="flex flex-1 items-start justify-center px-4 pt-8 pb-16 sm:pt-16">
        <section className="flex w-full max-w-md flex-col gap-6 border bg-card p-6 sm:p-8">
          <h1 className="text-2xl">{title}</h1>
          {children}
        </section>
      </main>
    </div>
  );
}

function Note({ children }: { children: ReactNode }) {
  return <p className="text-sm leading-relaxed text-muted-foreground">{children}</p>;
}

export default async function InvitationPage({ params }: { params: Promise<{ token: string }> }) {
  // Per request: the invitation state and the session are runtime facts.
  await connection();
  const { token } = await params;
  const [preview, session] = await Promise.all([getDb().then((db) => getInvitationPreview(db, token)), getSession()]);

  if (!preview) {
    return (
      <Shell title="Esta invitación no existe">
        <Note>Revisa el enlace o pide uno nuevo a quien te invitó. Si ya tienes cuenta, puedes entrar directamente.</Note>
        <Button asChild variant="outline" className="w-fit">
          <Link href="/login">Ir a entrar</Link>
        </Button>
      </Shell>
    );
  }
  if (preview.state === "accepted") {
    return (
      <Shell title="Esta invitación ya se ha usado">
        <Note>Si eras tú, ya formas parte de {preview.club.name}.</Note>
        <Button asChild variant="outline" className="w-fit">
          <Link href="/clubs">Ver mis clubes</Link>
        </Button>
      </Shell>
    );
  }
  if (preview.state === "expired") {
    return (
      <Shell title="Esta invitación ha caducado">
        <Note>Pide a quien te invitó a {preview.club.name} que te envíe un enlace nuevo.</Note>
      </Shell>
    );
  }

  const title = `Te han invitado a ${preview.club.name}`;
  const intro = (
    <Note>
      Entrarás como MEMBER. La invitación es para <span className="font-medium text-foreground">{preview.email}</span> y
      caduca el {dateFormat.format(preview.expiresAt)}.
    </Note>
  );

  if (!session) {
    return (
      <Shell title={title}>
        {intro}
        <InvitationAuthForm token={token} email={preview.email} />
      </Shell>
    );
  }
  if (session.user.email !== preview.email) {
    return (
      <Shell title={title}>
        {intro}
        <Note>
          Has entrado como <span className="font-medium text-foreground">{session.user.email}</span>. Para aceptar,
          usa la cuenta de {preview.email}.
        </Note>
        <SwitchAccountButton />
      </Shell>
    );
  }
  if (!session.user.emailVerified) {
    return (
      <Shell title="Verifica tu email">
        <Note>
          Te hemos enviado un enlace a <span className="font-medium text-foreground">{preview.email}</span>. Ábrelo para
          confirmar que el email es tuyo y volverás aquí para unirte a {preview.club.name}.
        </Note>
        <ResendVerificationButton email={preview.email} token={token} />
      </Shell>
    );
  }
  return (
    <Shell title={title}>
      {intro}
      <AcceptInvitationButton token={token} clubName={preview.club.name} />
    </Shell>
  );
}
