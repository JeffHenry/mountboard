# 2. Tenancy enforcement and cross-shop access

Date: 2026-12-21
Status: Accepted

## Context

Every shop's data lives in one Postgres database, separated by `shop_id`. Two things reach that database:

- The app's server code, through Drizzle over `DATABASE_URL`. That connection uses the `postgres` role, which bypasses Row Level Security, so RLS policies don't limit what Drizzle queries return.
- Supabase's public data API (PostgREST), through the anon key that ships to every browser for magic-link auth. RLS is the only thing that stops this key from reading tables directly.

Two features must read data before they know which shop it belongs to: the public status page, which starts from a token in the URL, and the daily reminder cron, which covers every shop.

## Decision

### Tenancy is enforced in app code

- Every query in `src/features/*/queries.ts` takes `shopId` and filters by it, through the tenancy helper in `src/server/`.
- Each tenant-scoped query has an integration test in which a second shop tries to read or change the row and fails. These tests are the safety net. There is no second tenancy layer in the database.

### RLS locks down the public API

- RLS is enabled on every table in the `public` schema, with no policies for `anon` or `authenticated`. Through the anon key, every table reads as empty and rejects writes.
- The browser never queries tables. All data goes through server components, server actions and route handlers.
- Photo uploads use signed upload URLs created on the server, so Storage buckets need no broad policies. Photos shown on the status page use short-lived signed URLs.
- Two integration tests enforce this: every table in `public` has RLS enabled, and the anon key can't read a row from any table.

### Exactly two functions may read across shops

Both live in `src/server/cross-tenant.ts`. An ESLint `no-restricted-imports` rule allows only `src/app/s/[token]/` and `src/app/api/cron/` to import that file.

1. `resolveStatusToken(token)` returns `{ shopId, jobId }` or nothing. It returns no other columns. The status page then uses the normal shop-scoped queries with a public projection: stage, estimated window, balance and shared photos only.
   - Tokens are 128+ random bits. The database stores only their SHA-256 hash, so a database leak exposes no working links.
   - A shop can regenerate a job's token, which revokes the old link.
2. `listShopIds()` returns shop IDs and nothing else. The cron route loops over them and calls the normal shop-scoped code for each shop.
   - The route rejects requests without the `CRON_SECRET` bearer token.
   - Each reminder sent is recorded, so a repeated run doesn't send it twice.
   - Vercel Hobby cron runs once a day at an imprecise time. That is enough for day-count reminders.

Adding a third cross-shop function needs a new ADR.

## Alternatives considered

- **Run Drizzle queries as `authenticated` so RLS applies** (`set local role` and `request.jwt.claims` in a transaction per request). This gives two real tenancy layers, but every table needs correct policies, every request needs a transaction, and failures are harder to debug. Revisit if code ever queries tables from the browser.
- **Look up the status page job by token in one step.** This is one query fewer, but the unscoped code would have to know which columns are safe to show. Resolving to IDs first keeps the unscoped part to one row of two IDs.
- **One cross-shop query for all due reminders.** This is faster, but the reminder rules would then run outside the normal scoped code. Looping over shops keeps one code path.

## Consequences

- `.claude/rules/database.md` and the tenancy rule in `CLAUDE.md` describe this split.
- A tenancy bug in app code isn't caught by the database. The cross-shop integration tests must exist for every query, and reviews check for them.
- `CRON_SECRET` goes into `.env.example` and `src/server/env.ts` when the cron route is built.
