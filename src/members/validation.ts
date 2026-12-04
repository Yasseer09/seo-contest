import { z } from "zod";
import { MEMBERSHIP_STATUSES, PERMISSION_NAMES, ROLE_NAMES } from "@/db/schema";
import { InvalidInputError } from "./errors";

export const idSchema = z.string().trim().min(1).max(128);
export const roleSchema = z.enum(ROLE_NAMES);
export const permissionSchema = z.enum(PERMISSION_NAMES);
export const membershipStatusSchema = z.enum(MEMBERSHIP_STATUSES);

/** Trimmed, lower-cased email: the only form stored in `users.email`. */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email().max(254));

export const nameSchema = z.string().trim().min(1).max(120);

export function parseInput<Schema extends z.ZodType>(schema: Schema, value: unknown): z.output<Schema> {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new InvalidInputError("Invalid input", {
      issues: result.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
    });
  }
  return result.data;
}

/** Escapes LIKE wildcards so user search text matches literally. */
export function escapeLikePattern(text: string): string {
  return text.replace(/[\\%_]/g, (character) => `\\${character}`);
}
