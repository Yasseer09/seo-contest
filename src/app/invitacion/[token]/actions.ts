"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { acceptInvitation, isDomainError } from "@/members";
import { fail, toActionError, type ActionResult } from "@/lib/action-result";
import { getDb } from "@/lib/db";
import { requireSession } from "@/lib/session";

const REASON_COPY: Record<string, string> = {
  EMAIL_MISMATCH: "Esta invitación es para otro email. Entra con la cuenta invitada.",
  EMAIL_NOT_VERIFIED: "Verifica tu email antes de aceptar la invitación.",
  INVITATION_USED: "Esta invitación ya se ha usado.",
  INVITATION_EXPIRED: "Esta invitación ha caducado. Pide una nueva a quien te invitó.",
  INVITATION_NOT_FOUND: "Esta invitación no existe.",
};

/** The account comes from the session; the data module checks email, verification and expiry. */
export async function acceptInvitationAction(token: string): Promise<ActionResult> {
  const { user } = await requireSession();
  let slug: string;
  try {
    const { club } = await acceptInvitation(await getDb(), user.id, token);
    slug = club.slug;
  } catch (error) {
    const reason = isDomainError(error) ? error.details.reason : undefined;
    if (typeof reason === "string" && REASON_COPY[reason]) return fail(REASON_COPY[reason]);
    return toActionError(error, { conflict: "Ya formas parte de este club." });
  }
  revalidatePath("/", "layout");
  redirect(`/clubs/${slug}`);
}
