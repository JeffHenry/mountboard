---
name: ship-prep
description: Prepare commit messages and a pull request description for the current changes, then stop so the developer can review, commit and push. Use after self-review passes.
disable-model-invocation: true
argument-hint: "[issue-number]"
---

Prepare the current changes for the developer to ship. Issue: $ARGUMENTS

1. Run `npm run check`. If anything fails, stop and report it instead of continuing.
2. Run `git status` and `git diff --stat`. Group the changes into logical commits (one concern each: schema and migration, feature logic and tests, UI, docs).
3. For each commit, print:
   - The files it contains
   - A Conventional Commit message: `type(scope): imperative summary` under 72 characters, a blank line, a short body explaining why, and `Refs #<issue>`
   - The exact commands for me to run, in order, for example:
     ```
     git add src/db/schema/jobs.ts drizzle/0003_add_tag_code.sql
     git commit -m "feat(db): add tag_code to jobs" -m "Refs #12"
     ```
4. Print the pull request description by filling in `.github/pull_request_template.md`: summary, linked issue (`Closes #<issue>`), what changed, how it was tested (with the check results), screenshots needed (list which screens), migration notes, and the checklist with items you verified ticked.
5. Print the push and PR commands for me to run: `git push -u origin <branch>` and `gh pr create --base main --title "<title>" --body-file <file>`. If writing the body to a file helps, save it as `.pr-body.md` (it's gitignored).
6. Stop. Don't run git add, commit, push or gh pr create yourself.
