"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Database } from "@/db/client";
import {
  addMember,
  approveMembership,
  assignRole,
  getClubBySlug,
  inviteToClub,
  isDomainError,
  reactivateMember,
  removeMember,
  requestMembership,
  type ClubSummary,
  type RoleName,
} from "@/members";
import { fail, ok, toActionError, type ActionResult } from "@/lib/action-result";
import { getDb } from "@/lib/db";
import { requireSession } from "@/lib/session";

const slugSchema = z.string().trim().min(1).max(60);
const userIdSchema = z.string().trim().min(1).max(128);
const roleSchema = z.enum(["ADMIN", "MANAGER", "MEMBER"]);
const emailSchema = z.string().trim().toLowerCase().pipe(z.email()).pipe(z.string().max(254));
const removeModeSchema = z.enum(["deactivate", "delete"]);

interface ClubContext {
  db: Database;
  actorId: string;
  club: ClubSummary;
}

/**
 * Runs a club operation for the signed-in user. The actor always comes from the session;
 * the data module checks the actor's permission in the club inside the same transaction.
 */
async function inClub(
  slug: unknown,
  work: (context: ClubContext) => Promise<string>,
  copy?: Parameters<typeof toActionError>[1],
): Promise<ActionResult> {
  const { user } = await requireSession();
  const parsedSlug = slugSchema.safeParse(slug);
  if (!parsedSlug.success) return fail("Ese club no existe.");
  try {
    const db = await getDb();
    const club = await getClubBySlug(db, parsedSlug.data);
    const message = await work({ db, actorId: user.id, club });
    revalidatePath("/", "layout");
    return ok(message);
  } catch (error) {
    return toActionError(error, copy);
  }
}

export async function requestAccessAction(slug: string): Promise<ActionResult> {
  return inClub(slug, async ({ db, actorId, club }) => {
    await requestMembership(db, actorId, club.id);
    return `Solicitud enviada a ${club.name}. Te avisaremos cuando la aprueben.`;
  });
}

export async function addMemberAction(slug: string, email: string): Promise<ActionResult> {
  const parsedEmail = emailSchema.safeParse(email);
  if (!parsedEmail.success) return fail("Escribe un email válido.");
  return inClub(
    slug,
    async ({ db, actorId, club }) => {
      const member = await addMember(db, actorId, club.id, { email: parsedEmail.data });
      return `${member.name} se ha unido a ${club.name} como MEMBER.`;
    },
    { notFound: "No hay ninguna cuenta SEA con ese email." },
  );
}

export async function approveMemberAction(slug: string, userId: string): Promise<ActionResult> {
  const target = userIdSchema.safeParse(userId);
  if (!target.success) return fail("Ese miembro no existe.");
  return inClub(slug, async ({ db, actorId, club }) => {
    const member = await approveMembership(db, actorId, club.id, target.data);
    return `Has aprobado la solicitud de ${member.name}.`;
  });
}

export async function reactivateMemberAction(slug: string, userId: string): Promise<ActionResult> {
  const target = userIdSchema.safeParse(userId);
  if (!target.success) return fail("Ese miembro no existe.");
  return inClub(slug, async ({ db, actorId, club }) => {
    const member = await reactivateMember(db, actorId, club.id, target.data);
    return `${member.name} vuelve a estar activo.`;
  });
}

export async function assignRoleAction(slug: string, userId: string, role: RoleName): Promise<ActionResult> {
  const target = userIdSchema.safeParse(userId);
  const newRole = roleSchema.safeParse(role);
  if (!target.success || !newRole.success) return fail("Ese rol no existe.");
  return inClub(slug, async ({ db, actorId, club }) => {
    const member = await assignRole(db, actorId, club.id, target.data, newRole.data);
    return `${member.name} ahora es ${member.role}.`;
  });
}

export async function removeMemberAction(
  slug: string,
  userId: string,
  mode: "deactivate" | "delete",
): Promise<ActionResult> {
  const target = userIdSchema.safeParse(userId);
  const parsedMode = removeModeSchema.safeParse(mode);
  if (!target.success || !parsedMode.success) return fail("Esa acción no existe.");
  return inClub(slug, async ({ db, actorId, club }) => {
    const member = await removeMember(db, actorId, club.id, target.data, { mode: parsedMode.data });
    return parsedMode.data === "delete"
      ? `${member.name} ya no forma parte de ${club.name}.`
      : `Has dado de baja a ${member.name}. Su historial se conserva.`;
  });
}

export type InviteResult =
  | { ok: true; message: string; link: string; expiresAt: string }
  | { ok: false; error: string };

/**
 * Invites an email without an SEA account. The server fixes the role (MEMBER) and checks
 * members.create; inviting the same email twice renews the link instead of duplicating it.
 */
export async function inviteMemberAction(slug: string, email: string): Promise<InviteResult> {
  const { user } = await requireSession();
  const parsedSlug = slugSchema.safeParse(slug);
  if (!parsedSlug.success) return { ok: false, error: "Ese club no existe." };
  const parsedEmail = emailSchema.safeParse(email);
  if (!parsedEmail.success) return { ok: false, error: "Escribe un email válido." };
  try {
    const db = await getDb();
    const club = await getClubBySlug(db, parsedSlug.data);
    const invitation = await inviteToClub(db, user.id, club.id, parsedEmail.data);
    const base = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
    return {
      ok: true,
      message: `Invitación creada para ${invitation.email}.`,
      link: new URL(`/invitacion/${invitation.token}`, base).toString(),
      expiresAt: invitation.expiresAt.toISOString(),
    };
  } catch (error) {
    if (isDomainError(error) && error.details.reason === "ACCOUNT_EXISTS") {
      return { ok: false, error: "Ese email ya tiene cuenta SEA: usa «Añadir» para darlo de alta." };
    }
    const result = toActionError(error);
    return { ok: false, error: result.ok ? "Algo ha fallado. Inténtalo de nuevo." : result.error };
  }
}
