"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClub } from "@/members";
import { fail, toActionError, type ActionResult } from "@/lib/action-result";
import { getDb } from "@/lib/db";
import { requireSession } from "@/lib/session";

const createClubSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .max(60)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
});

export type CreateClubResult = ActionResult & { slug?: string };

export async function createClubAction(input: { name: string; slug: string }): Promise<CreateClubResult> {
  const { user } = await requireSession();
  const parsed = createClubSchema.safeParse(input);
  if (!parsed.success) {
    return fail("Pon un nombre de al menos 2 letras y un slug con minúsculas, números y guiones.");
  }
  try {
    const club = await createClub(await getDb(), user.id, parsed.data);
    revalidatePath("/", "layout");
    return { ok: true, message: `Club «${club.name}» creado. Eres su ADMIN.`, slug: club.slug };
  } catch (error) {
    return toActionError(error, { conflict: "Ya existe un club con ese nombre o ese slug." });
  }
}
