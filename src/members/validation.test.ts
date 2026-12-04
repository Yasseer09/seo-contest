import { describe, expect, it } from "vitest";
import { databaseUrlFromEnv } from "@/db/client";
import {
  AccessDeniedError,
  ConflictError,
  HTTP_STATUS_BY_CODE,
  InvalidInputError,
  isDomainError,
  NotFoundError,
  postgresErrorCode,
} from "./errors";
import { emailSchema, escapeLikePattern, parseInput } from "./validation";

describe("domain errors", () => {
  it("carry a stable code and the HTTP status a backend should answer with", () => {
    expect(new AccessDeniedError().httpStatus).toBe(403);
    expect(new NotFoundError().httpStatus).toBe(404);
    expect(new InvalidInputError().httpStatus).toBe(422);
    expect(new ConflictError().httpStatus).toBe(409);
    expect(HTTP_STATUS_BY_CODE).toEqual({ ACCESS_DENIED: 403, NOT_FOUND: 404, INVALID_INPUT: 422, CONFLICT: 409 });
    expect(isDomainError(new ConflictError())).toBe(true);
    expect(isDomainError(new Error("boom"))).toBe(false);
  });

  it("finds the Postgres SQLSTATE through wrapped driver errors", () => {
    const driverError = Object.assign(new Error("duplicate key"), { code: "23505" });
    const wrapped = Object.assign(new Error("Failed query"), { cause: driverError });
    expect(postgresErrorCode(wrapped)).toBe("23505");
    expect(postgresErrorCode(new Error("no code"))).toBeUndefined();
  });
});

describe("input validation", () => {
  it("normalizes emails to trimmed lower case", () => {
    expect(parseInput(emailSchema, "  Ana.Ruiz@SEA.Example ")).toBe("ana.ruiz@sea.example");
  });

  it("reports invalid input with the offending fields", () => {
    expect(() => parseInput(emailSchema, "no-at-sign")).toThrow(InvalidInputError);
  });

  it("escapes LIKE wildcards so search text matches literally", () => {
    expect(escapeLikePattern("50%_off\\")).toBe("50\\%\\_off\\\\");
  });
});

describe("database configuration", () => {
  it("prefers DATABASE_URL", () => {
    expect(databaseUrlFromEnv({ NODE_ENV: "test", DATABASE_URL: "postgres://a:b@h:5432/d", DB_HOST: "ignored" })).toBe(
      "postgres://a:b@h:5432/d",
    );
  });

  it("builds a URL from the DB_* parts injected by ECS, encoding credentials", () => {
    expect(
      databaseUrlFromEnv({
        NODE_ENV: "test",
        DB_HOST: "db.internal",
        DB_PORT: "5432",
        DB_NAME: "sea",
        DB_USER: "app",
        DB_PASSWORD: "p@ss/w:rd",
      }),
    ).toBe("postgres://app:p%40ss%2Fw%3Ard@db.internal:5432/sea");
  });

  it("falls back to embedded PGlite when nothing is configured", () => {
    expect(databaseUrlFromEnv({ NODE_ENV: "test" })).toBeUndefined();
  });
});
