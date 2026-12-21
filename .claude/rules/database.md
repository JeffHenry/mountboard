---
paths:
  - "src/db/**/*"
  - "drizzle/**/*"
  - "src/features/**/queries.ts"
  - "drizzle.config.*"
  - "supabase/**/*"
---

# Database rules

- Change the schema in `src/db/schema/`, then run `npm run db:generate`. Never hand-write SQL in `drizzle/` and never edit a migration that has merged to main
- Never use `drizzle-kit push`. Every schema change ships as a migration file in the same PR as the code that needs it
- Migrations must be backward compatible with the code on main, because production runs migrations before the new code deploys. Use expand then contract: add the new column, ship code that uses it, remove the old column in a later PR
- Every table except lookup tables has `id` (uuid), `shop_id` (uuid, foreign key, indexed), `created_at`, `updated_at`
- Enable Row Level Security on every table and add no policies for `anon` or `authenticated`. RLS locks down Supabase's public API; it doesn't apply to Drizzle, which connects as `postgres`. Tenancy comes from app code filtering by `shop_id`, proven by cross-shop tests. See `docs/adr/0002-tenancy-enforcement.md`
- Only `src/server/cross-tenant.ts` may query without a `shop_id` filter, and only through its two functions. Don't add a third without a new ADR
- Money columns are `integer` cents named `*_cents`. Timestamps are `timestamptz`
- `stage_events` and `payments` are append-only: no UPDATE or DELETE in app code. Corrections are new rows
- Ledger rows are never hard-deleted (state retention rules). Use a `voided_at` timestamp
- Add an index for every foreign key and for each column used in a frequent filter (`current_stage`, `finished_at`)
- Queries select only the columns they need and paginate lists. No unbounded `select *` over a shop's jobs
- Run migrations only against local Supabase, with `npm run db:migrate`. It refuses any host but `localhost` or `127.0.0.1`. Staging and production migrations run in GitHub Actions through `npm run db:migrate:remote`, which Claude never runs
