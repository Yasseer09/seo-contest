export type DomainErrorCode = "ACCESS_DENIED" | "NOT_FOUND" | "INVALID_INPUT" | "CONFLICT";

/** HTTP status a backend should answer with for each domain error code. */
export const HTTP_STATUS_BY_CODE: Record<DomainErrorCode, number> = {
  ACCESS_DENIED: 403,
  NOT_FOUND: 404,
  INVALID_INPUT: 422,
  CONFLICT: 409,
};

export class DomainError extends Error {
  constructor(
    readonly code: DomainErrorCode,
    message: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = new.target.name;
  }

  get httpStatus(): number {
    return HTTP_STATUS_BY_CODE[this.code];
  }
}

export class AccessDeniedError extends DomainError {
  constructor(message = "You do not have access to this operation", details?: Record<string, unknown>) {
    super("ACCESS_DENIED", message, details);
  }
}

export class NotFoundError extends DomainError {
  constructor(message = "Resource not found", details?: Record<string, unknown>) {
    super("NOT_FOUND", message, details);
  }
}

export class InvalidInputError extends DomainError {
  constructor(message = "Invalid input", details?: Record<string, unknown>) {
    super("INVALID_INPUT", message, details);
  }
}

export class ConflictError extends DomainError {
  constructor(message = "The operation conflicts with the current state", details?: Record<string, unknown>) {
    super("CONFLICT", message, details);
  }
}

export function isDomainError(error: unknown): error is DomainError {
  return error instanceof DomainError;
}

/** Postgres SQLSTATE of a driver error, looking through Drizzle's wrapping. */
export function postgresErrorCode(error: unknown): string | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current && typeof current === "object"; depth += 1) {
    const code = (current as { code?: unknown }).code;
    if (typeof code === "string" && /^[0-9A-Z]{5}$/.test(code)) return code;
    current = (current as { cause?: unknown }).cause;
  }
  return undefined;
}

export const PG_UNIQUE_VIOLATION = "23505";
export const PG_FOREIGN_KEY_VIOLATION = "23503";
export const PG_CHECK_VIOLATION = "23514";
