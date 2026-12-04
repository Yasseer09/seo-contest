# AGENTS.md

Working agreement for humans and coding agents on this repo.

## What we are building

Module 3 of the SEA platform (Hackathon AWS x SEA, 4 Dec 2026): **Miembros y roles**,
a per-club member database with roles and permissions, shipped as a container on AWS.
User-facing copy is Spanish (es-ES). Code, comments, commits and specs are English.

## The loop

Every behavior change goes through these steps in order. Skipping one needs a reason
written in the PR description.

1. **Grill** (`grill-me` → `grilling`). Before a feature or any ambiguous change, interview
   the user until no decision is silently assumed. Facts are the agent's job (read the code,
   check the docs); decisions are the user's. Record the outcome in the change's `design.md`.
2. **Specify** (`openspec-propose`). Create `openspec/changes/<change-id>/` with `proposal.md`,
   delta specs (`SHALL` requirements, each with `#### Scenario:` blocks), `design.md` and
   `tasks.md`. Run `openspec validate <change-id> --strict` before writing code.
3. **Build test-first** (`tdd`, then `openspec-apply-change`). One vertical slice at a time:
   write one failing test for one scenario, make it pass with the least code, repeat.
   Tick the task in `tasks.md` when its tests are green.
4. **Refactor** (`codebase-design`, `improve-codebase-architecture`). Only on green. Deepen
   modules, delete duplication, keep the public interface small. Tests stay green throughout.
5. **De-slop** (`antislop` with `antislop-code`, `antislop-ui`, `antislop-copywriting`,
   `antislop-human`, `antislop-layoutmobile`). Pass over every file the change touched.
6. **Review**. `owasp-security` for anything touching auth, authorization, input handling,
   secrets, Docker or Terraform. `web-design-guidelines` for UI changes.
7. **Archive** (`openspec-archive-change`) once merged, so `openspec/specs/` stays the source
   of truth for current behavior.

Trivial changes (typos, dependency bumps, formatting) skip steps 1, 2 and 7.

## Definition of done

- Every scenario in the change's specs has at least one test that names it.
- `lint`, `typecheck`, `test` and `build` pass locally and in CI.
- No `TODO`, commented-out code, `any`, or `eslint-disable` without a one-line reason.
- Authorization checked on the server for every new action or route (see below).
- UI works by keyboard, at 360 px wide, and in light and dark themes.
- `tasks.md` reflects reality; the OpenSpec change validates with `--strict`.

## Security rules

- **Deny by default.** Every server action and route handler resolves the session, then asks
  the policy module whether the actor may perform the action on that club. Hiding a button
  is UX, never access control.
- Never trust role, club or user ids sent by the client; derive them from the session and
  the database.
- Validate all input at the boundary with zod. Parse, don't cast.
- No secrets in the repo. `.env.example` lists names only; real values live in AWS Secrets
  Manager or a local `.env` that git ignores.
- Every change to members, roles or permissions writes an audit entry in the same transaction.
- Collect only the personal data the feature needs (RGPD data minimization).
- Infrastructure is least-privilege: private subnets for the database, scoped IAM roles,
  encryption at rest, no long-lived AWS keys in CI (GitHub OIDC).

## Skills map

| Job | Skill |
| --- | --- |
| Remove ambiguity before building | `grill-me`, `grilling` |
| Spec-driven development | `openspec`, `openspec-propose`, `openspec-apply-change`, `openspec-archive-change` |
| Test-first implementation | `tdd` |
| Module and interface design, refactoring | `codebase-design`, `improve-codebase-architecture` |
| Visual direction and UI craft | `impeccable`, `frontend-design`, `shadcn` |
| React and Next.js performance and composition | `vercel-react-best-practices`, `vercel-composition-patterns` |
| UI review and accessibility | `web-design-guidelines`, `antislop-human` |
| Browser checks | `webapp-testing` |
| Security review | `owasp-security`, `security-review` |
| Terraform | `terraform-style-guide`, `terraform-test` |
| Remove AI slop from code, UI and copy | `antislop` and its companions |

Third-party skills are pinned in `skills-lock.json`; restore them with `npx skills install`.

## Git

- Conventional Commits (`feat:`, `fix:`, `test:`, `refactor:`, `chore:`, `docs:`, `infra:`).
- Commit at every green step of the TDD loop; the history should read as red → green → refactor.
- Hackathon mode (until submission on 4 Dec 2026, 20:00): trunk-based on `main`. Parallel
  lanes work in git worktrees on their own branches and merge into `main` when green.
  After the hackathon, every change goes through a PR with green CI.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
