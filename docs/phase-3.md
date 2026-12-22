# Phase 3 | Community features

## What changed

| Files | Purpose |
|---|---|
| supabase/migrations/20261222000600_community.sql and 20261222000700_media.sql | Skill updates, voting and activity aggregates, mentions, reply alerts, duplicate and burst controls, image references and visibility checks |
| src/server/actions.ts and src/lib/community.ts | Origin-checked Next.js actions, Zod validation, actor-scoped transactions and explicit database permissions |
| src/server/demo.ts, demo-session.ts, db.ts and tests/local.sql | Local-only in-memory database, signed temporary identities and per-request role switching |
| src/components/forms.tsx, editor.tsx and src/app/{onboarding,profile,people} | Four steps, profile and skill editing, privacy, work status, completeness and endorsements |
| src/app/hubs and src/server/hubs.ts | Discovery filters, new hubs and sub-hubs, public joining, requests, invitations by member ID, owner settings and moderator appointments |
| src/components/{feed,member-shell,markdown,action}.tsx and src/app/{home,saved,notifications} | Personalized feeds, five post types, Markdown toolbar and preview, reply nesting, voting, reactions, accepted answers, moderation, history and bookmarks |
| src/server/media.ts, src/app/api/media and src/components/images.tsx | Decode, resize and WebP re-encoding, alt text, database-checked download and 60-second Storage links |
| src/components/live.tsx and src/app/api/live | Supabase change subscriptions forwarded as refresh signals through a session-bound server stream. No service credential or row contents are sent over the stream. Demo mode uses periodic refresh. |
| tests/e2e/community.spec.ts, tests/unit/community.test.ts and supabase/tests/community.sql | Two-account browser journeys, input constraints and private media tests |

## Repeat verification

Use the demo instructions in the README. Keep the server running on port 3000. In another terminal in this folder run

```sh
npm run lint
npm run check
npm test
npx playwright install chromium
WECONNECT_DEMO=1 npm run e2e
```

With installed Google Chrome use CHROME=1 WECONNECT_DEMO=1 npm run e2e. Run the suite on a fresh demo. The tests create temporary members, posts and a private hub. Restart for a clean slate.

Manually verify a public question, accept a nested answer, edit within 15 minutes, inspect history as a moderator and lock the thread. Verify private profiles in a signed-out browser. On a disposable Supabase instance verify signup and PKCE, the restricted database role, signed image isolation after membership changes and delivery across two active sessions. Keep WECONNECT_DEMO disabled in all deployments.

## Limits and deployment gates

- Only the local PostgreSQL simulation was exercised. Real Supabase Auth, Storage, publication membership and Realtime delivery are unverified. Server streams require hosting that permits long-lived responses. Test reconnection and load before launch.
- Demo data is shared within a single process, resets on restart and uses a temporary verified identity. Use only fictional data on loopback. Users can see public demo profiles and posts. Never deploy this mode.
- The editor uses Markdown with formatting buttons and preview. Links display their URL and domain. Remote metadata fetching, a visual WYSIWYG mode and automatic reputation screening are deferred. Image upload is limited to five images per post, 5 MB each and 9 MB combined. Hosting limits may be lower. Configure orphaned-object cleanup and upload quotas before enabling public uploads.
- Results are bounded, without full cursor navigation. Trending currently uses membership. Suggestions score industry and role keywords. Profile editing accepts one portfolio URL. Individual endorsement eligibility requires a post and reply. Comment reactions, dedicated notification filters, complete localization and refined form errors remain open.
- Existing database rules enforce the two-pin and nesting limits. The current settings page exposes approvals, role changes and invitations. The reports queue, extended moderation and dashboards belong to Phase 4. Events, jobs and resources tabs are informational only.
