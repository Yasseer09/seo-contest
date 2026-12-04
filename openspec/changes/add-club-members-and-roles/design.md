# Design

## Context

The Next.js + Better Auth app is built in parallel; this module owns the schema and the rules in `specs/club-membership`.

## Decisions

- **TypeScript + Drizzle on PostgreSQL** (Node 24, pnpm). PGlite in-process when `DATABASE_URL` is unset (dev, tests); Amazon RDS via `pg` in AWS. Replaces the Python/SQLAlchemy/SQLite fallback: the team picked Drizzle + Better Auth, and tests share production's SQL semantics. PostgreSQL always enforces foreign keys; a test proves it.
- **Better Auth owns identity.** `users` is its user table plus `status`; `session`, `account`, `verification` share the schema. Hashes live only in `account`; public queries select explicit columns.
- **Actor from the session.** `actorId` comes from the session, `clubId` names the target club, client-sent ids are ignored. Names: the brief's, in camelCase.
- **Permissions as data.** `role_permissions` (composite PK) is seeded by migration, joined on every call, never cached.
- **Authorize, then look up.** Parse input (zod), check the actor's permission in the club, then load the target by `(club_id, user_id)`, so existence never leaks.
- **Integrity in the database.** CHECKs on both status sets and `email = lower(btrim(email))`; unique indexes on email, `lower(clubs.name)`, `(user_id, club_id)`.
- **Reactivation** is `approveMembership` on an inactive membership and needs `roles.assign`, so a MANAGER never reactivates an ADMIN.
- **Audit** (beyond the brief): `audit_log(actor_id, club_id, target_user_id, action, before, after, created_at)` in the same transaction; no foreign key to memberships, so deletions keep history.

## Concurrency

`assignRole` and `removeMember` run in one transaction: `SELECT … FROM clubs WHERE id = $1 FOR UPDATE`, count the other active ADMINs with active accounts, then write. Changes to one club queue on that row, so two admins demoting each other cannot both pass. Rejected: SERIALIZABLE retries (more paths), triggers (hidden from tests). PGlite has one connection, so the race test runs on PostgreSQL in CI.

## Error taxonomy

`DomainError` with `code`: ACCESS_DENIED 403, NOT_FOUND 404, INVALID_INPUT 422 (zod), CONFLICT 409 (also SQLSTATE 23505). Others: 500, no details.

## Risks / Trade-offs

- [Better Auth schema drift] → contract test on the `users` columns we read.
- [Account deactivated elsewhere can strand a club's admins] → flagged to the app lane.
- [Default VPC lacks private subnets (AGENTS.md)] → RDS not public, ingress only from the ECS tasks, encrypted; accepted for the hackathon.
- [Seeded users need demo logins] → app lane creates them via Better Auth, password from env, never committed.
