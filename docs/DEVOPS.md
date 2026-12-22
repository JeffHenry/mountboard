# DevOps process

MountBoard uses GitHub Flow with a staging step: short-lived branches off `main`, a pull request with automated checks and a preview deployment for QA, a squash merge that deploys to staging, and a manual, approved release to production.

The developer commits, pushes, merges and releases. Claude Code drafts, builds, tests, reviews and prepares, then stops.

## The lifecycle of one feature

| Step            | Who                              | What happens                                                                                                                                       |
| --------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Draft        | Claude Code, then you            | `/feature-draft <name>` writes `docs/features/NNN-slug.md` and prints the issue text. You create the GitHub issue and note its number in the draft |
| 2. Branch       | You (or approve Claude's prompt) | `git switch main`, `git pull`, `git switch -c feat/<issue>-<slug>`                                                                                 |
| 3. Build        | Claude Code                      | Plans, waits for your OK, writes tests, implements, runs `npm run check`                                                                           |
| 4. Review       | Claude Code, then you            | `/self-review` finds and fixes issues. You read the diff in VS Code's Source Control view                                                          |
| 5. Commit       | You                              | `/ship-prep <issue>` prints commit messages and commands. You run them. Husky runs lint-staged and commitlint on each commit                       |
| 6. Pull request | You                              | `git push -u origin <branch>`, then `gh pr create --body-file .pr-body.md` (or the GitHub website). CI runs and Vercel posts a preview link        |
| 7. QA           | You                              | Click through the preview on your phone. Tick the PR checklist. Fix anything on the same branch and push again                                     |
| 8. Merge        | You                              | Squash merge once every required check is green. GitHub deletes the branch. Staging migrates and deploys                                           |
| 9. Release      | You                              | Actions tab, "Release to production", enter a version, approve. Production migrates and deploys                                                    |

Hotfixes follow the same path on a `fix/<issue>-<slug>` branch, then a patch release.

## Naming

- Branches: `<type>/<issue>-<slug>`, e.g. `feat/12-intake-form`, `fix/31-balance-rounding`
- Commits and PR titles: Conventional Commits, `type(scope): summary`. Types: feat, fix, chore, docs, test, refactor, perf, ci, build, revert. Scopes match feature folders: intake, jobs, payments, ledger, notices, db, ui, rules
- Releases: semantic versions. `0.x.y` until the MVP is done. Bump minor for features, patch for fixes

## Environments

| Environment | App                                                           | Database                | Deploys when                         |
| ----------- | ------------------------------------------------------------- | ----------------------- | ------------------------------------ |
| Local       | `npm run dev`                                                 | Local Supabase (Docker) | You run it                           |
| Preview     | Vercel preview, one per PR                                    | Staging Supabase        | Every push to a PR branch            |
| Staging     | Vercel project `mountboard-staging`, production branch `main` | Staging Supabase        | Every merge to `main`                |
| Production  | Vercel project `mountboard`, production branch `release`      | Production Supabase     | The release workflow moves `release` |

Previews share the staging database, and migrations reach staging only after merge. For a PR that changes the schema, QA it locally rather than on the preview.

Staging also deploys the app and runs `deploy-staging.yml` at the same time, so for a minute or two after a schema PR merges, staging can run new code against the old schema and show errors. This is accepted: production migrates before it deploys, and only you use staging. If you start demoing on staging right after a merge, make the staging Vercel project skip `main` builds and have `deploy-staging.yml` call a Vercel deploy hook after migrating.

## Checks on every pull request

| Check                                                | Workflow   | What it enforces                                                                             |
| ---------------------------------------------------- | ---------- | -------------------------------------------------------------------------------------------- |
| `pr-title`                                           | ci.yml     | Conventional Commit PR title (it becomes the squash commit message)                          |
| `quality`                                            | ci.yml     | ESLint, Prettier, TypeScript, unit tests with coverage thresholds, schema matches migrations |
| `build`                                              | ci.yml     | `next build` succeeds                                                                        |
| `integration`                                        | ci.yml     | Migrations apply to a fresh local Supabase; integration and Playwright e2e tests pass        |
| `dependency-review`                                  | ci.yml     | No new dependency with a known high-severity vulnerability                                   |
| `codeql (javascript-typescript)`, `codeql (actions)` | codeql.yml | Static security analysis of the code and the workflows                                       |

Jobs skip their steps until the app exists (`package-lock.json`, `supabase/config.jsonc`, `playwright.config.ts`), so the first push passes before milestone 2 is built.

## One-time setup

Do these in order. Claude Code is blocked from doing the GitHub and git parts on purpose.

### 1. Install on Windows

- Node.js (the version in `.nvmrc`)
- Git for Windows. Claude Code uses its Git Bash for shell commands and hooks
- Docker Desktop (local Supabase runs in containers)
- VS Code with the Claude Code extension, and the GitHub CLI (`gh`)

### 2. Create the local repo and first commit

```
mkdir mountboard && cd mountboard
# copy every file from this kit into the folder, including the hidden .claude and .github folders
git init -b main
git add .
git commit -m "chore: add project scaffolding and DevOps kit"
```

### 3. Create the GitHub repo

A public repo is recommended: rulesets, CodeQL and secret scanning are free on public repos with GitHub Free, and the repo doubles as your portfolio. Private repos need GitHub Pro for rulesets.

```
gh auth login
gh repo create mountboard --public --source . --remote origin --push
```

Then edit `.github/CODEOWNERS` with your username and commit that on your first branch.

### 4. Repository settings (Settings > General)

- Pull requests: allow squash merging only. Default commit message: "Pull request title and description"
- Turn on "Automatically delete head branches" and "Always suggest updating pull request branches"
- Labels (Issues > Labels): create `type: bug`, `type: feature`, `type: task` and `status: draft`. The issue forms (Feature, Bug, Task) apply them, and GitHub silently drops labels that don't exist

### 5. Security (Settings > Advanced Security)

- Dependabot alerts and Dependabot security updates: on
- Secret scanning and push protection: on
- Code scanning: leave default setup off, because `codeql.yml` is the advanced setup

### 6. Rulesets (Settings > Rules > Rulesets)

**`main` ruleset**, target: default branch, enforcement: active, bypass list: empty

- Restrict deletions; Block force pushes; Require linear history
- Require a pull request before merging: 0 required approvals (GitHub doesn't let you approve your own PR, so CODEOWNERS only requests your review), dismiss stale approvals, require conversation resolution, allowed merge method: squash
- Require status checks to pass, and require branches to be up to date: `pr-title`, `quality`, `build`, `integration`, `dependency-review`, `codeql (javascript-typescript)`, `codeql (actions)`. Checks only appear in the picker after they've run once, so add them after your first PR

**`release` ruleset**, target: branch `release`: Restrict deletions, Block force pushes. Only the release workflow should move this branch. Never push to it by hand.

**`tags` ruleset**, target: tags `v*`: Restrict updates, Restrict deletions.

### 7. Supabase

- Local: `npm run db:start` runs the stack in Docker. Only one local Supabase stack can hold the default ports at a time; stop another project's stack before starting this one
- Create two hosted projects: `mountboard-staging` and `mountboard-production`. The free plan allows two active projects; staging pausing after a week idle is fine
- From each project's Connect button, copy two connection strings and keep them with the database password:
  - **Session pooler** (port 5432) for the GitHub environment secrets in step 8. Don't use the Direct connection: it's IPv6-only on the free plan, and GitHub's runners can't reach IPv6
  - **Transaction pooler** (port 6543) for Vercel's `DATABASE_URL` in step 9, as Supabase recommends for serverless functions
- Replace `[YOUR-DATABASE-PASSWORD]` in each string, brackets included, with the real password. The easiest choice is a generated password of letters and digits. If the password has symbols, percent-encode them (`%`→`%25`, `@`→`%40`, `#`→`%23`, `/`→`%2F`, `?`→`%3F`, `:`→`%3A`), or the migration fails with "URI malformed". Don't paste the password into an online encoder
- After step 9, set each project's Authentication > URL Configuration: Site URL to that Vercel project's domain, and for staging also add your Vercel preview URL pattern to Redirect URLs so magic links work on PR previews

### 8. GitHub environments (Settings > Environments)

- `staging`: secret `STAGING_DATABASE_URL` (Session pooler string). Deployment branches: `main` only
- `production`: secret `PRODUCTION_DATABASE_URL` (Session pooler string). Required reviewer: you. Leave "Prevent self-review" unticked, or you can't approve your own release. Deployment branches: `main` only

### 9. Vercel

Do this once the foundation PR has merged to `main`. Vercel detects the framework from the default branch when you import, so an import before the app is on `main` sets the Framework Preset to "Other", and builds then fail with "No Output Directory named public".

Vercel's names differ from ours. In each Vercel project, "Production" means that project's production branch and "Preview" means every other branch. In `mountboard-staging`, Production is our staging site.

For both projects:

- Import the repo, then check that Framework Preset is **Next.js** and that the Build Command, Output Directory and Install Command overrides are off. If a build fails with "No Output Directory named public", fix the preset in Settings > Build and Deployment and redeploy
- Node.js version 24.x (Settings > Build and Deployment), to match `.nvmrc`
- Env vars come from `.env.example`. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to type **Config**: Next.js puts them in the browser bundle, so "Sensitive" protects nothing and Vercel warns about it. Set `SUPABASE_SERVICE_ROLE_KEY` and `DATABASE_URL` (the Transaction pooler string) to **Sensitive**. Leave out `RESEND_API_KEY` until email exists, and never set `SKIP_ENV_VALIDATION`, which is for CI only
- Env vars are built into the app, so redeploy after changing one

Then:

- Project `mountboard-staging` from this repo: production branch `main`, staging values applied to Production and Preview, so PR previews use the staging database. Optionally, set its Ignored Build Step to `[ "$VERCEL_GIT_COMMIT_REF" = "release" ] && exit 0 || exit 1` so it skips the `release` branch
- Project `mountboard` from the same repo: production values applied to Production only. Set the production branch to `release` in Settings > Environments > Production > Branch Tracking; the import sets it to `main`, and a `release` deployment labelled Preview means it's still `main`. Set the Ignored Build Step to `[ "$VERCEL_GIT_COMMIT_REF" = "release" ] && exit 1 || exit 0` so it builds only `release` (Vercel builds when the command exits 1 and skips when it exits 0). It has nothing to deploy until the first release creates the `release` branch. If you create the project after that, go to Deployments > Create Deployment and deploy `release` once by hand
- Server code validates env vars the first time it reads them (`src/server/env.ts`), so a missing variable fails with its name rather than a confusing error later
- Vercel's Hobby plan is for non-commercial use. Move to Pro before charging shops

### 10. Open the project in Claude Code

1. Open the folder in VS Code and start Claude Code. Accept "Trust this folder" so the project's settings and hooks load
2. Run `/permissions` and check the allow, ask and deny lists match `.claude/settings.json`. Run `/hooks` and check the PreToolUse guard is listed
3. Ask Claude to run `cd ..`. It should be blocked with a "Blocked by .claude/hooks/guard-commands.mjs" message. That confirms the guard hook runs. (Testing with `git commit` doesn't prove this: the deny rule blocks it before the hook is consulted)
4. Create the first branch yourself: `git switch -c chore/1-foundation`
5. Give Claude the bootstrap prompt below

## Bootstrap prompt for milestone 2

> Read CLAUDE.md, README.md and docs/DEVOPS.md. We're on branch `chore/1-foundation` for issue #1, milestone 2 (Foundation). Plan, then wait for my OK before writing files.
>
> Scaffold the app in this folder without overwriting the existing kit files: Next.js App Router with TypeScript strict, Tailwind and shadcn/ui, the folder layout from CLAUDE.md. Add every npm script from CLAUDE.md's command table, plus `db:start`, `db:stop` and `db:status` using the Supabase CLI as a devDependency. Configure ESLint (flat config) and Prettier, Vitest with the coverage thresholds in `.claude/rules/testing.md`, Playwright with one smoke test, Drizzle with `drizzle.config.ts`, `supabase init`, and `src/server/env.ts` validating env with Zod and honoring `SKIP_ENV_VALIDATION=true`. Add Husky, lint-staged and commitlint (conventional config) so my local commits are linted. Add `src/lib/money.ts` with tests as the first real module.
>
> Also set up the guards from `docs/adr/0002-tenancy-enforcement.md` and `.claude/rules/database.md`. Pin the Supabase CLI devDependency to an exact version; CI runs it from `node_modules/.bin`. Add `scripts/lib/assert-local-db.mjs`, which exits with an error unless `DATABASE_URL` points at `localhost` or `127.0.0.1`. Call it from `db:migrate`, from `db:seed` if you add one, and from the Vitest integration setup. Add `db:migrate:remote`, which refuses to run unless `GITHUB_ACTIONS=true`. Add an ESLint `no-restricted-imports` rule so only `src/app/s/[token]/` and `src/app/api/cron/` can import `src/server/cross-tenant.ts`. Add the two RLS lockdown integration tests: every table in `public` has RLS enabled, and the anon key reads no rows.
>
> Finish with `npm run check` passing, `/self-review`, then `/ship-prep 1`.

## What protects your machine, and what doesn't

| Layer                                                                         | Enforced by                 | Covers                                                                                                                                                                     |
| ----------------------------------------------------------------------------- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CLAUDE.md`, `.claude/rules/`                                                 | Claude's judgment           | How Claude should work. Guidance only                                                                                                                                      |
| Permission rules in `.claude/settings.json`                                   | Claude Code                 | Denies git history changes, GitHub writes, global installs, `.env` access, remote migrations; asks before installs, branch changes, deletes, edits to CI and Claude config |
| `blockReadsOutsideWorkingDirectories`, `blockWritesOutsideWorkingDirectories` | Claude Code                 | Claude's file tools can't read or write outside the project                                                                                                                |
| `.claude/hooks/guard-commands.mjs`                                            | Claude Code PreToolUse hook | Catches rewritten forms the rules miss: `git -C . push`, `bash -c "..."`, `cd ..`, absolute paths, redirects out of the project, `curl \| sh`, system tools                |
| Rulesets and required checks                                                  | GitHub                      | Nothing reaches `main` without a PR and green checks, even if something slips locally                                                                                      |

None of this is a sandbox. Shell commands run with your user's rights, and text matching can be worked around. For a hard boundary, run Claude Code inside WSL2 and turn on Bash sandboxing with `/sandbox`, or use a dev container. Don't run Claude Code with `--dangerously-skip-permissions`; the project settings disable bypass mode anyway.

To check the guard after editing it, pipe a sample into it:

```
echo '{"tool_name":"Bash","cwd":".","tool_input":{"command":"git -C . push"}}' | node .claude/hooks/guard-commands.mjs
```

Exit code 2 and a "Blocked by" message mean it works.
