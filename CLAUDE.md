# MountBoard

MountBoard tracks taxidermy mounts from drop-off to pickup, keeps state wildlife records, and gives customers a status link. Product scope and MVP boundaries are in @README.md. If a request falls outside "MVP scope (v1)" in the README, say so and stop before writing code.

## Stack (fixed; propose an ADR in `docs/adr/` before changing any of it)

- Next.js (App Router) + TypeScript (strict), React Server Components by default. Next 16 differs from older versions: check the docs bundled in `node_modules/next/dist/docs/` before using an API you're unsure of
- Supabase: Postgres, Auth (magic link), Storage. Drizzle ORM for schema, queries and migrations
- Zod for every input boundary, React Hook Form for forms, Tailwind + shadcn/ui for UI
- Vitest (unit, integration), Playwright (e2e), ESLint + Prettier
- npm only (never pnpm/yarn/bun). Node version is in `.nvmrc`
- Hosting: Vercel. CI: GitHub Actions (`.github/workflows/`)

## Commands

| Task                                                                                              | Command                                                      |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Lint, format, types, unit tests with coverage, `db:check`, build (CI's quality and build jobs)    | `npm run check`                                              |
| Lint / fix                                                                                        | `npm run lint` / `npm run lint:fix`                          |
| Format / verify formatting                                                                        | `npm run format` / `npm run format:check`                    |
| Type check                                                                                        | `npm run typecheck`                                          |
| Unit tests / with coverage                                                                        | `npm run test` / `npm run test:coverage`                     |
| Integration tests (local Supabase)                                                                | `npm run test:integration`                                   |
| E2E tests                                                                                         | `npm run test:e2e`                                           |
| Start / stop / inspect local Supabase                                                             | `npm run db:start` / `npm run db:stop` / `npm run db:status` |
| Generate a migration from schema changes                                                          | `npm run db:generate`                                        |
| Apply migrations to the LOCAL database only                                                       | `npm run db:migrate`                                         |
| Check migration history is consistent (CI also fails if the schema has changes with no migration) | `npm run db:check`                                           |

If a script in this table doesn't exist yet, add it to `package.json` rather than running the tool by another route.

`npm run check` leaves out the integration and e2e tests because they need Docker and local Supabase running. Run them too before handing back work that touches the database, routes or the critical path.

`npm run db:migrate:remote` also exists. Only GitHub Actions runs it, to migrate staging and production. Claude never runs it; the settings and hook block it.

## Project layout

```
src/
  app/                 Routes only. Thin: read params, call a feature, render
    (shop)/            Authenticated shop screens
    s/[token]/         Public customer status page (no login)
    api/               Route handlers for webhooks and cron only
  features/<name>/     One folder per domain: intake, jobs, payments, ledger, notices
    actions.ts         Server actions: auth check, Zod parse, call service. No logic
    service.ts         Business rules. Pure functions where possible
    queries.ts         Drizzle reads/writes, always tenant-scoped
    schemas.ts         Zod schemas and inferred types
    components/        UI used only by this feature
    *.test.ts          Unit tests next to the code they test
  components/ui/       shadcn/ui primitives (generated; change via the CLI, not by hand)
  db/schema/           Drizzle table definitions, one file per table group
  rules/               State rule packs (typed, versioned config) and the rule engine
  lib/                 Framework-free helpers: money, dates, tokens, errors
  server/              env.ts (Zod-validated env), auth/session, tenancy guard, cross-tenant.ts
drizzle/               Generated SQL migrations. Never edit one that has merged to main
scripts/               Node scripts for package.json and CI (e.g. lib/assert-local-db.mjs)
tests/factories/       Test data builders that take overrides
tests/integration/     Tests that need a real Postgres
tests/e2e/             Playwright specs
docs/features/         Feature drafts (specs), one per issue
docs/adr/              Architecture decision records
```

Put new code where this layout says. If nothing fits, ask before creating a new top-level folder.

## Code standards

- TypeScript strict. No `any` (use `unknown` and narrow). No `!` non-null assertions outside tests. No `@ts-ignore`; `@ts-expect-error` only with a reason
- Validate all external input with Zod at the boundary: server actions, route handlers, search params, env vars
- Every query in `features/*/queries.ts` takes `shopId` and filters by it. Never fetch a row by `id` alone. Use the tenancy helper in `src/server/`. The only exceptions are the two functions in `src/server/cross-tenant.ts` (status token lookup and shop list for cron), per `docs/adr/0002-tenancy-enforcement.md`
- Money is integer cents (`number` of cents, named `*Cents`). Never floats. Use `src/lib/money.ts` for math and display
- Timestamps are stored as UTC `timestamptz`. Convert to the shop's time zone only for display and day-count rules
- Server-only modules start with `import 'server-only'`. Add `'use client'` only to components that need state, effects or browser APIs
- Files and folders are kebab-case, React components PascalCase, functions camelCase, constants UPPER_SNAKE_CASE
- Throw domain errors from `src/lib/errors.ts` in services; actions turn them into user-facing messages. Never show stack traces or raw DB errors to users
- No commented-out code, no `console.log` in committed code (use the logger), no TODO without an issue number like `TODO(#42)`
- Keep functions small and single-purpose. Prefer composition over abstraction until a pattern repeats three times

## Testing

- Every change ships with tests in the same change. New service or rule function: test the happy path, edge cases, and invalid input
- Bug fix: write a failing test that reproduces it first, then fix
- Unit tests mock `queries.ts`; no network and no real database. Integration tests in `tests/integration/` use local Supabase
- Anything touching tenancy gets a test proving shop A can't read or change shop B's data
- Never delete, skip (`.skip`, `.only`), or weaken a test to make a run pass, and never lower coverage thresholds. If a test seems wrong, explain why and ask
- E2E covers the critical path: intake, stage change, customer status page, payment, pickup

## Git and DevOps workflow

The full process is in `docs/DEVOPS.md`. Your part:

- You may run read-only git: `git status`, `git diff`, `git log`, `git show`, `git branch --list`
- Create a branch only when I ask, named `<type>/<issue-number>-<short-slug>`, e.g. `feat/12-intake-form`. Types: feat, fix, chore, docs, test, refactor, ci
- You never commit, push, merge, rebase, reset, tag, stash-drop, or discard changes. I do those. Settings and a hook block these commands. If one is blocked, don't look for another way to run it: stop and tell me
- You never create, edit, merge or close GitHub PRs, issues, releases or secrets. You draft the text; I publish it
- Commit messages follow Conventional Commits: `type(scope): summary` in the imperative, under 72 characters, with `Refs #<issue>` in the body
- One logical change per commit. If the work spans several, propose how to split it

## How to work a task

1. Read the issue and its draft in `docs/features/`. If there's no draft and the task is more than a small fix, run `/feature-draft` first
2. Plan before editing: list the files you'll touch and the tests you'll add. Wait for my OK on anything larger than a small fix
3. Write or update tests, then implement until they pass
4. Run `npm run check`. Fix every failure; don't hand back failing work
5. Run `/self-review` and fix what it finds
6. Run `/ship-prep` to give me the commit message(s) and PR description, then stop. I review, commit and push

## Safety on this machine (Windows)

- Work only inside this repository. Don't read or write files outside it, and don't use absolute paths that point outside it
- Never read, print, copy or edit `.env` files except `.env.example`. New env vars go in `.env.example` and `src/server/env.ts`; I fill in the values
- Don't install anything globally, change system or user settings, edit PATH, the registry, or shell profiles, or run anything as administrator
- Don't download and run scripts (no `curl | sh`, `iwr | iex`). Use npm packages through `package.json`
- Ask before adding a dependency. Say what it does, why existing code can't, and check it's actively maintained
- Database commands run against local Supabase only. Never point a command at staging or production
- Keep `package.json` scripts cross-platform: Node scripts or cross-platform packages, no bash-only syntax
- Use forward slashes in paths in code and config

## Definition of done

- [ ] Change is inside MVP scope and matches the feature draft's acceptance criteria
- [ ] `npm run check` passes locally
- [ ] New and changed code has tests; coverage didn't drop
- [ ] No secrets, PII or debug output added
- [ ] Migrations generated (not hand-written) and backward compatible with the code currently on main
- [ ] Docs updated where behavior changed (README, feature draft, ADR)
- [ ] `/ship-prep` output handed over
