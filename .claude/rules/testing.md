---
paths:
  - "**/*.test.ts"
  - "**/*.test.tsx"
  - "tests/**/*"
  - "vitest.config.*"
  - "playwright.config.*"
---

# Testing rules

- Name tests by behavior: `it('rejects intake without a harvest date when the state requires it')`, not `it('works')`
- Arrange, act, assert, with a blank line between each part. One behavior per test
- Build test data with factory helpers in `tests/factories/`, not long inline objects. Factories take overrides
- Unit tests: mock the `queries.ts` layer with `vi.mock`. Never hit the network, the real clock or a real database
- Freeze time with `vi.useFakeTimers()` and `vi.setSystemTime()` for anything date-based (countdowns, retention, quoted windows)
- Money tests use integer cents and check rounding at boundaries (0, 1 cent, large values)
- Integration tests in `tests/integration/` run against local Supabase, reset their own data, and never depend on test order. Their setup calls `scripts/lib/assert-local-db.mjs` and stops if the database isn't local
- Every tenant-scoped query has an integration test where a second shop tries to read or change the row and fails
- Keep the RLS lockdown tests from ADR 0002 passing: every `public` table has RLS enabled, and the anon key reads no rows
- E2E tests in `tests/e2e/` use Playwright locators by role and label (`getByRole`, `getByLabel`), not CSS selectors or test IDs unless there's no accessible name
- Coverage thresholds live in `vitest.config.mts`: 80% lines overall, 90% for `src/rules/` and `src/lib/money.ts`. Never lower them
- No `.only`, no `.skip` without an issue number in a comment, no snapshot tests for logic
