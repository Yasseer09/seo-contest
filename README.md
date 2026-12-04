# SEA · Miembros y roles

Module 3 of the SEA platform: a per-club member directory with roles and permissions.
Next.js (App Router) + Better Auth + Drizzle on PostgreSQL (embedded PGlite locally),
shipped as a standalone container on AWS.

## Run it locally

```bash
pnpm install
cp .env.example .env.local   # set BETTER_AUTH_SECRET to 32+ random characters
pnpm dev                     # http://localhost:3000
```

Without `DATABASE_URL` or `DB_HOST` the app uses an embedded PGlite database in `./.pglite`.
On startup (`src/instrumentation.ts`) it applies the migrations and, with `DEMO_MODE=true`,
loads the demo clubs and people.

### Demo accounts (`DEMO_MODE=true`)

Every demo account uses the password `sea-demo-2026`; the login page lists them and fills the
form in one click.

| Account | Clubs |
| --- | --- |
| lucia.martin@sea.example | ADMIN Robótica, MEMBER Ciberseguridad |
| andres.romero@sea.example | ADMIN Robótica |
| javier.ruiz@sea.example | MANAGER Robótica |
| pablo.torres@sea.example | MEMBER Robótica, pending in Inteligencia Artificial |
| diego.fernandez@sea.example | ADMIN Ciberseguridad (no access to Robótica: shows "Solicitar acceso") |
| irene.alonso@sea.example | MANAGER Ciberseguridad |
| marta.gomez@sea.example | ADMIN Inteligencia Artificial |
| hugo.castillo@sea.example | Inactive account: sign-in is refused |

## Scripts

| Script | What it does |
| --- | --- |
| `pnpm dev` / `pnpm build` / `pnpm start` | Next.js dev server, production build, production server |
| `pnpm lint` | Biome lint over the app code (`src/app`, `src/components`, `src/lib`) |
| `pnpm typecheck` | `tsc --noEmit` over the whole repo |
| `pnpm test` | Unit and integration tests (PGlite, or `TEST_DATABASE_URL`) |
| `pnpm db:migrate` / `db:seed` / `db:reset` | Database maintenance from the CLI |

## Environment

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` or `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_SSL` | PostgreSQL connection (ECS injects the `DB_*` parts) |
| `PGLITE_DATA_DIR` | Embedded database directory when no PostgreSQL is configured |
| `BETTER_AUTH_SECRET` | Session signing secret, 32+ random characters (Secrets Manager in AWS) |
| `BETTER_AUTH_URL` | Public URL of the app; Better Auth trusts this origin only |
| `DEMO_MODE` | `true` seeds the demo data and shows the demo accounts on /login |

## How access control works

- Every page and server action resolves the session first (`requireSession()` in
  `src/lib/session.ts`) and takes the actor from it, never from the form or the URL.
- Every operation goes through the data module (`@/members`), which checks the actor's
  permission in that club and writes the audit entry in the same transaction.
- The UI reads the viewer's permissions (`getPermissions`) only to decide what to show:
  controls the viewer may not use are disabled with a tooltip naming the missing permission.
- Deactivated accounts never get a session (Better Auth `session.create.before` hook).
- Form and URL input is parsed with zod before it reaches the data module.

## Layout

```
src/app/            routes: /login, /clubs, /clubs/[slug] (members, roles, actividad), /api/*
src/components/     app shell, member table controls, shadcn/ui primitives in ui/
src/lib/            database handle, Better Auth, session helpers, action results, labels
src/members/        data module: permissions, members, clubs, audit log
src/db/             schema, migrations, seed, database client
```

`GET /api/health` answers `{ "ok": true }` for the load balancer.
