# MountBoard

MountBoard tracks every taxidermy mount from drop-off to pickup, keeps the state-required wildlife records as part of normal work, and gives each customer a status link so they stop calling the shop.

## Mission

Give small taxidermy shops their bench time back by making every mount's status, balance and paperwork answerable in one tap.

## Who it's for

- Primary: owners of 1-3 person taxidermy shops
- Secondary: shop helpers (stage updates), customers (status page, no login)

## MVP scope (v1)

1. Shop setup with editable stages and one state rule pack
2. Intake: customer, specimens, state-required fields, deposit, tag code
3. Job board (kanban by stage, overdue filter)
4. One-tap stage updates with photos
5. Customer status page via private token link; email notifications
6. Payments ledger (record only, no card processing)
7. State ledger with CSV and PDF export
8. Pickup and unclaimed-mount countdown (reminders only)

## Not in v1

Card processing, native apps, full offline mode, more than one state, multi-location, inventory, tannery integrations, accounting sync, public booking.

## Stack

Next.js (App Router, TypeScript), Supabase (Postgres, Auth, Storage), Drizzle ORM, Zod, React Hook Form, Tailwind + shadcn/ui, Vitest + Playwright, npm, GitHub Actions, Vercel.

## Development

- Requirements: Node (version in `.nvmrc`), Git for Windows, Docker Desktop (for local Supabase). The Supabase CLI comes with `npm ci`
- Setup: `npm ci`, `npm run db:start`, copy `.env.example` to `.env.local` and fill it from `npm run db:status`, then `npm run db:migrate` and `npm run dev`. Run `npx playwright install chromium` once for the e2e tests
- Before opening a PR: `npm run check`, plus `npm run test:integration` and `npm run test:e2e` (they need local Supabase running)
- Workflow, branching, releases: [docs/DEVOPS.md](docs/DEVOPS.md)

## Rules for contributors (and Claude Code)

- Every query is scoped by shop_id; tests must prove cross-shop reads fail.
- Status tokens are random (128+ bits); the public page never shows address or license numbers.
- State rules live in typed, versioned config with tests and source citations.
- Money is stored in integer cents.
- A feature not listed in MVP scope needs a written change to this README first.

## Disclaimer

MountBoard keeps records and sends reminders. Each shop is responsible for following its state's laws.
