# Proposal: Club members and roles

## Why

Module 3 of the SEA platform needs a per-club member database where what a person may do depends on their role in that club. The Next.js app needs one data module to call, and the demo must show one identity allowed in one club and denied in another.

## What Changes

- PostgreSQL schema: users (Better Auth's user table plus `status`), clubs, memberships holding the role, roles, permissions, role_permissions, audit_log.
- Three fixed roles (ADMIN, MANAGER, MEMBER) with a seeded permission matrix.
- Query contract: `getPermissions`, `hasPermission`, `listMembers`.
- Authorized operations: users, clubs (creator becomes first ADMIN), `addMember`, `requestMembership`, `approveMembership`, `assignRole`, `removeMember`.
- Last-active-ADMIN protection that holds under concurrent requests.
- Typed errors: ACCESS_DENIED, NOT_FOUND, INVALID_INPUT, CONFLICT.
- Idempotent demo seed: 3 clubs, 12 fictional users.

## Capabilities

### New Capabilities

- `club-membership`: club-scoped members, roles, permissions and the rules that guard them.

### Modified Capabilities

None.

## Impact

- New TypeScript data module called by the app's server actions and route handlers.
- Dependencies: drizzle-orm, drizzle-kit, @electric-sql/pglite, pg, zod.
- Database: in-process PGlite for dev and tests, Amazon RDS PostgreSQL in AWS.
- Parallel infra lane: ECS Fargate, ALB, RDS, ECR, Secrets Manager, GitHub Actions with OIDC, region eu-north-1 (the only region the hackathon account allows).

## Out of scope

- UI screens, sign-up and login (the Better Auth app owns them).
- Editing global accounts (name, email, account status).
- Custom roles or per-club permission editing.
- Invitations, notifications, data export.
