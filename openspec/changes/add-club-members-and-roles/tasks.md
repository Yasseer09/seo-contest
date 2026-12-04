# Tasks

Each scenario's test is named after its `#### Scenario:` title.

## 1. Integration contract and first query

- [ ] 1.1 Scaffold the TypeScript package (Node 24, pnpm, Vitest, Drizzle, zod); verify `pnpm lint`, `pnpm typecheck` and `pnpm test` pass on an empty suite.
- [ ] 1.2 Publish the integration contract for the app lane: exported function signatures, result types, `DomainError` codes, Better Auth `users` model name and `status` field; verify the app lane type-checks against it.
- [ ] 1.3 Add the DB client (PGlite when `DATABASE_URL` is unset, `pg` otherwise) and the first migration with all tables, foreign keys, unique indexes and CHECKs; verify the "Relational member model" scenarios pass.
- [ ] 1.4 Seed the role/permission matrix in a migration; verify the "Fixed role permission matrix" scenarios pass.
- [ ] 1.5 Implement `getPermissions` and `hasPermission`; verify the "Permission queries" scenarios pass.
- [ ] 1.6 Implement `DomainError`, its HTTP mapping and the zod input schemas; verify the "Typed errors" scenarios pass.
- [ ] 1.7 Implement `listMembers` with role, status and search filters (LIKE wildcards escaped) and explicit columns; verify the "Member listing" and "No credentials in public results" scenarios pass.

## 2. Authorized operations

- [ ] 2.1 Add the shared authorize step (permission check in the club, then target lookup by club and user); verify the "Club-scoped authorization" scenarios pass.
- [ ] 2.2 Implement `createUser` and `getUser`; verify the "User records" scenarios pass.
- [ ] 2.3 Implement `createClub` (club plus first ADMIN in one transaction), `getClub` and `listMyClubs`; verify the "Club creation with first admin" and "Club reads" scenarios pass.
- [ ] 2.4 Implement `addMember` and `requestMembership`; verify the "Adding and requesting membership" scenarios pass.
- [ ] 2.5 Implement `approveMembership` with reactivation; verify the "Approving and reactivating membership" scenarios pass.
- [ ] 2.6 Implement `assignRole` and `removeMember`; verify the "Assigning roles" and "Removing members" scenarios pass.
- [ ] 2.7 Add the last-active-ADMIN guard (club row `FOR UPDATE`, then count) to `assignRole` and `removeMember`; verify the "Last active admin protection" scenarios pass, the race scenario against PostgreSQL.
- [ ] 2.8 Write an `audit_log` row in the same transaction for every mutation; verify the "Audit trail" scenarios pass.

## 3. Seed and tests

- [ ] 3.1 Write the idempotent seed (`pnpm db:seed`): 3 clubs, 12 fictional users on `example.test`, every role and status, the Robótica ADMIN who is a Ciberseguridad MEMBER; verify the "Idempotent demo seed" scenarios pass.
- [ ] 3.2 Write the central journey test on seeded data; verify the "Cross-club role journey" scenarios pass.
- [ ] 3.3 Add a check that every `#### Scenario:` title appears in a test name; verify it runs in `pnpm test` and fails on a missing one.

## 4. Delivery docs

- [ ] 4.1 Document local setup, `DATABASE_URL`, migrate and seed commands, and the public API in the README; verify the commands work on a clean clone.
- [ ] 4.2 Add `.env.example` with variable names only; verify no secret values are committed.
- [ ] 4.3 Write the es-ES demo script for the cross-club journey; verify it runs end to end on the deployed URL.

## 5. Infra/CI (parallel lane)

- [ ] 5.1 Write a multi-stage Dockerfile (Node 24, non-root user); verify `docker build` succeeds and the container answers its health check.
- [ ] 5.2 Write Terraform for ECR, ECS Fargate behind an ALB in the default VPC, RDS PostgreSQL db.t4g.micro (encrypted, not public, ingress only from ECS) and Secrets Manager, in eu-south-2; verify `terraform validate` and `terraform plan` succeed.
- [ ] 5.3 Create the GitHub OIDC role scoped to ECR push and ECS deploy for this repo; verify CI holds no long-lived AWS keys.
- [ ] 5.4 Add the CI workflow: lint, typecheck, unit tests on PGlite, integration tests on a PostgreSQL service container, image build; verify a green run.
- [ ] 5.5 Add the CD workflow: push to ECR, run migrations and seed as a one-off ECS task, deploy the service; verify the deployed health URL responds.
