---
name: self-review
description: Review the current uncommitted changes like a strict senior reviewer before handing work back. Use at the end of every task, before ship-prep.
argument-hint: "[optional focus area]"
---

Review the working-tree changes. Focus area, if given: $ARGUMENTS

1. Run `git status` and `git diff` (and `git diff --staged`) to see every change. Read each changed file in full, not only the hunks.
2. Check each item and note file:line for every finding:
   - **Scope**: matches the feature draft's acceptance criteria; nothing outside MVP scope; no unrelated edits
   - **Correctness**: edge cases, empty and null input, time zones, cents rounding, error paths
   - **Tenancy and security**: every query filters by `shop_id`; Zod validation at every boundary; no secrets, PII or stack traces exposed; the public status page shows nothing private
   - **Data**: migration generated, backward compatible, indexed; append-only tables not updated
   - **Tests**: new behavior covered; a regression test for each bug fixed; no `.only` or `.skip`; no weakened assertions
   - **Structure**: code lives where CLAUDE.md's layout says; actions are thin; no duplication worth extracting; names say what things do
   - **Standards**: no `any`, no `!`, no `console.log`, no commented-out code, no TODO without an issue number
   - **UI**: phone width, labels, aria attributes, loading and empty states
   - **Docs**: README, feature draft or ADR updated if behavior changed
3. Run `npm run check` and report the result.
4. Output a table of findings with severity (blocker, should-fix, nit), file:line, and the fix. Then fix every blocker and should-fix, re-run `npm run check`, and list what you changed.
5. Don't stage or commit anything.
