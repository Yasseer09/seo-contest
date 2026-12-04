import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getClubBySlug, getPermissions, isDomainError, listMyClubs } from "@/members";
import { getDb } from "./db";

/** Per-request loaders shared by layouts and pages, so each query runs once per render. */
export const loadMyClubs = cache(async (userId: string) => listMyClubs(await getDb(), userId));

export const loadClub = cache(async (slug: string) => {
  try {
    return await getClubBySlug(await getDb(), slug);
  } catch (error) {
    if (isDomainError(error) && (error.code === "NOT_FOUND" || error.code === "INVALID_INPUT")) notFound();
    throw error;
  }
});

export const loadPermissions = cache(async (userId: string, clubId: string) =>
  getPermissions(await getDb(), userId, clubId),
);

/** The viewer's own membership in a club, if any (any status). */
export async function loadMyMembership(userId: string, clubId: string) {
  const clubs = await loadMyClubs(userId);
  return clubs.find((club) => club.id === clubId) ?? null;
}
