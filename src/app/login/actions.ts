"use server";

import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ACCOUNT_INACTIVE, getAuth } from "@/lib/auth";

const signInSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()).pipe(z.string().max(254)),
  password: z.string().min(1).max(256),
});

export interface SignInState {
  error?: string;
  email?: string;
}

export async function signInAction(_previous: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get("email") ?? "");
  const parsed = signInSchema.safeParse({ email, password: formData.get("password") });
  if (!parsed.success) return { error: "Escribe un email válido y tu contraseña.", email };

  const auth = await getAuth();
  try {
    await auth.api.signInEmail({ body: parsed.data, headers: await headers() });
  } catch (error) {
    if (!(error instanceof APIError)) throw error;
    if (error.body?.code === ACCOUNT_INACTIVE || error.body?.message === ACCOUNT_INACTIVE) {
      return { error: "Esta cuenta está desactivada. Habla con quien administra tu club.", email };
    }
    return { error: "El email o la contraseña no son correctos.", email };
  }
  redirect("/clubs");
}
