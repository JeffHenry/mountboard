---
name: feature-draft
description: Draft a feature spec in docs/features/ and the matching GitHub issue text before any code is written. Use when starting a new feature or a change bigger than a small fix.
disable-model-invocation: true
argument-hint: "[issue-number or short feature name]"
---

Draft a feature for: $ARGUMENTS

1. Read `README.md` (MVP scope and non-goals) and list `docs/features/` to find the next number and any related drafts.
2. If the feature is outside MVP scope, say so, quote the README line it conflicts with, and stop.
3. Ask me up to three questions if the request leaves something open that changes the design. Otherwise go on.
4. Copy `docs/features/000-template.md` to `docs/features/<NNN>-<slug>.md` and fill in every section:
   - Problem and who has it (one paragraph)
   - User stories in "As a ___, I can ___ so that ___" form
   - Acceptance criteria as a checklist, each one testable
   - In scope / out of scope
   - Data model changes (tables, columns, migrations) and state rule pack changes
   - Screens touched
   - Test plan: unit, integration, e2e cases by name
   - Risks and open questions
   - Rough size: S (under a day), M (1–3 days), L (split it)
5. If the size is L, propose how to split it into smaller drafts and stop.
6. Print the GitHub issue text in a fenced block for me to paste: title in Conventional Commit style (`feat(intake): ...`), a two-sentence summary, the acceptance criteria, and a link to the draft file.
7. Suggest a branch name `feat/<issue-number>-<slug>`. Don't create the branch or the issue.
