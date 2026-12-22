# weconnect · Phase 1

A professional community platform organized around hubs. This package contains the database and architecture for the first phase. See the root README for the Phase 2 application.

[Architecture and planned application tree](architecture.md) · [Security and integration gates](../SECURITY.md)

## Run the database checks

Use Node.js 22 or newer and npm. From the folder containing this README run

```sh
npm ci && npm test
```

The runner starts a fresh in-memory PostgreSQL database with pg_trgm, supplies a minimal Auth and Storage interface, applies five migrations and executes three rollback-only SQL suites. Expect eight PASS lines. An error exits nonzero. No credentials, mail, network database, or Docker daemon are required for the tests. Initial dependency installation needs npm registry access or an existing cache.

| File | Responsibility |
|---|---|
| [Schema](../supabase/migrations/20261222000100_schema.sql) | Tables, constraints, indexes, private schema, backend role and baseline grants |
| [Access](../supabase/migrations/20261222000200_access.sql) | Row policies, field-specific writes and authorization predicates |
| [Workflows](../supabase/migrations/20261222000300_workflows.sql) | Auth provisioning, memberships, discussion counters, moderation, RSVP coordination, reminder queue and job screening |
| [Private features](../supabase/migrations/20261222000400_private.sql) | Bucket, publication registration, messaging, consent, endorsements, file authorization and owner aggregates |
| [Access tests](../supabase/tests/access.sql) | Six identities, visitor and browser grants, private reads, hiring, moderation, counters and waitlist |
| [Boundary tests](../supabase/tests/boundaries.sql) | Poll constraints, nesting, locks, muted accounts, requests and blocks |
| [Runner](../tests/db.mjs) | Disposable PostgreSQL harness with simulated identity claims |
| [Package](../package.json) and [lockfile](../package-lock.json) | Reproducible test dependency and command |

## Supabase integration check before Phase 2

Use a **fresh disposable** local Supabase stack. The first migration creates a database role and expects a new application schema. The tests assume empty tables. Never run these fixtures against customer data. With Docker, the Supabase CLI and psql installed, run from this folder

```sh
supabase init
supabase start
supabase status
```

Set LOCAL_DB_URL to the disposable database URI printed by the CLI. If the stack already applied the migrations on startup, skip the migration loop. Check for public.hubs first.

```sh
psql "$LOCAL_DB_URL" -X -c "select to_regclass('public.hubs')"
# Only on a blank stack
for migration in supabase/migrations/*.sql; do
  psql "$LOCAL_DB_URL" -X -v ON_ERROR_STOP=1 -f "$migration" || exit 1
done
for suite in supabase/tests/*.sql; do
  psql "$LOCAL_DB_URL" -X -v ON_ERROR_STOP=1 -f "$suite" || exit 1
done
```

Manual psql loading is for disposable validation only. Use tracked CLI migrations for persistent environments. Recreate the disposable database to rerun from scratch. Review real project grants, auth triggers, extension placement, existing bucket policies and publication membership before deployment. The embedded checks cannot verify them.

## Phase gates

1. **Architecture** — both SQL suites pass locally. Repeat on Supabase, verify independent-session races and review the access matrix before exposing endpoints.
2. **Foundation** — implement the Next.js shell, shared validation, restricted DB client, session refresh, OAuth, magic links, verification and recovery. Exercise redirect allowlists, logout and attempted writes with expired or unverified sessions.
3. **Core** — implement onboarding, discovery, authoring and live discussions. Test visitor-to-first-post timing and two-browser private-hub isolation.
4. **Extended** — implement event, hiring, messaging, search, moderation and dashboard interfaces and workers. Test simultaneous RSVPs, signed download permissions, reminder retries and audit records.
5. **Launch** — add the full fixture generator, test personas, Vitest/Playwright and accessibility suites, SEO, deployment runbook and roadmap. Measure public Lighthouse scores and Web Vitals. No launch metrics have been measured yet.
