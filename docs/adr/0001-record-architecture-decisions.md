# 1. Record architecture decisions

Date: 2026-12-21
Status: Accepted

## Context

MountBoard is built by one developer working with Claude Code. Decisions about the stack and structure need to survive between sessions so neither forgets why something is the way it is.

## Decision

Record each significant decision as a numbered file in `docs/adr/`: context, decision, consequences. A decision is significant if changing it later would touch more than one feature folder, or if it changes the stack listed in `CLAUDE.md`.

Initial decisions, recorded here so they don't need separate files:

- Next.js App Router with TypeScript strict, deployed on Vercel
- Supabase for Postgres, Auth and Storage; Drizzle for schema, queries and migrations
- npm as the only package manager
- GitHub Flow: short-lived branches off `main`, squash merges, PR previews for QA, `main` deploys to staging, a manual release workflow promotes to production
- The developer runs every commit, push and merge; Claude Code prepares changes and stops

## Consequences

Changing any item above needs a new ADR that supersedes this one. Claude Code proposes the ADR before changing the stack.
