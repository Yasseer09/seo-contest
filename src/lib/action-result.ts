import "server-only";
import { isDomainError, type DomainError, type DomainErrorCode } from "@/members";

export type ActionResult = { ok: true; message: string } | { ok: false; error: string; code?: DomainErrorCode };

export function ok(message: string): ActionResult {
  return { ok: true, message };
}

export function fail(error: string, code?: DomainErrorCode): ActionResult {
  return code ? { ok: false, error, code } : { ok: false, error };
}

interface ErrorCopy {
  /** Shown when the target (person, club) does not exist. */
  notFound?: string;
  /** Shown on a CONFLICT that is not one of the known reasons below. */
  conflict?: string;
}

/** Turns a domain error into a Spanish message. Anything unexpected is logged and hidden. */
export function toActionError(error: unknown, copy: ErrorCopy = {}): ActionResult {
  if (!isDomainError(error)) {
    console.error(error);
    return fail("Algo ha fallado. Inténtalo de nuevo.");
  }
  switch (error.code) {
    case "ACCESS_DENIED":
      return fail(accessDeniedMessage(error), error.code);
    case "NOT_FOUND":
      return fail(copy.notFound ?? "No lo hemos encontrado. Puede que ya no exista.", error.code);
    case "INVALID_INPUT":
      return fail("Revisa los datos: hay algún campo no válido.", error.code);
    case "CONFLICT":
      return fail(conflictMessage(error, copy.conflict), error.code);
  }
}

function accessDeniedMessage(error: DomainError): string {
  const permission = error.details.permission;
  return typeof permission === "string"
    ? `No tienes el permiso ${permission} en este club.`
    : "No tienes permiso para hacer esto.";
}

function conflictMessage(error: DomainError, fallback?: string): string {
  if (error.details.reason === "LAST_ACTIVE_ADMIN") return "El club necesita al menos un ADMIN activo.";
  if (error.message.includes("already has a membership")) {
    return "Esa persona ya es miembro del club o tiene una solicitud pendiente.";
  }
  if (error.message.includes("pending")) return "Esa solicitud ya no está pendiente.";
  if (error.message.includes("inactive")) return "Esa membresía ya está activa.";
  return fallback ?? "La operación choca con el estado actual. Recarga la página e inténtalo de nuevo.";
}
