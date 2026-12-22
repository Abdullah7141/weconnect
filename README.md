# weconnect

A professional community platform where members can ask questions, meet peers, organize events and find work inside focused hubs.

**Next.js · TypeScript · PostgreSQL · Supabase · Tailwind CSS · Playwright**

![weconnect landing page preview](docs/landing-preview.png)

## Project status

This is a working local MVP with ongoing development. The demo runs without external accounts. The hosted Supabase, Google OAuth, Storage, Realtime and email delivery paths still need live integration testing.

## A short tour

1. Create a demo identity and join **UI/UX Design**. Start a poll, comment on a discussion or bookmark a post.
2. Open **Events** to RSVP and download a calendar file. Explore jobs and submit a fictional PDF résumé.
3. In **Home → Demo role**, choose **Employer** to post a job. Open a private browser window as a second member to apply. Return to the employer session to move the applicant through the pipeline.
4. Create a request-only hub, approve a member and appoint a moderator. Review reports and inspect the moderation log in the local admin view.

Role switching is restricted to the local demo. Use only fictional details and sample documents.

## Engineering notes

- PostgreSQL row policies and restricted server transactions enforce access. SQL functions handle seat allocation, vote counters and moderation logs.
- Server actions validate input with Zod. Private file downloads check the viewer’s access before signing a short-lived URL.
- The local demo uses PGlite to run the same migrations as the hosted app. It simulates identities and does not send email.
- [Architecture](docs/architecture.md) · [Security review](SECURITY.md) · [Community implementation](docs/phase-3.md)

## Try the interactive demo

Use Node 22.13+ and npm on macOS or Linux. Leave database and Supabase settings blank. From this folder run

```sh
npm ci && npm run build && WECONNECT_DEMO=1 npm run start -- -H 127.0.0.1
```

Open http://localhost:3000/hubs and select **Try demo**. Use fictional profile details. Each demo session provisions a verified user in an isolated, in-memory PostgreSQL database. You can open a private window for a second identity. Data, cookies and images are temporary and become unusable after restart. Never expose this demo to the internet. To use a different port set APP_URL to the matching localhost origin and pass -p to next start.

[Phase 3 implementation, verification and limitations](docs/phase-3.md)

## Open the visitor preview

Use Node.js 22.13+ and npm. In this folder run

```sh
npm ci && npm run dev
```

Open http://localhost:3000. No credentials are needed to browse the eight sample communities, try search, open hub previews, change themes and view account screens. Authentication buttons stay disabled until configuration is complete. The sample records never enter the hosted database.

## Enable live accounts

1. Follow [database setup](docs/database.md) on a fresh development Supabase project. Apply all eight SQL migrations in order. Apply only outstanding migrations to existing databases. Run the rollback-only tests on an empty local instance. Review [security boundaries](SECURITY.md).
2. Using a privileged psql session, create the server login with the following commands. Set its password interactively and store the resulting URI privately. Never run the app as postgres or service_role.

```sql
create role weconnect_web login noinherit nobypassrls;
grant weconnect_api to weconnect_web;
\password weconnect_web
```

3. Copy .env.example to .env.local. Set APP_URL to the exact browser origin, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY from your project, DATABASE_URL to the restricted login's PostgreSQL URI and AUTH_SECRET to a fresh output of openssl rand -hex 32. Require certificate-verified TLS for remote databases. Set SUPABASE_SERVICE_ROLE_KEY only on the server for private Storage operations and scheduled reminder delivery. Use HTTPS for hosted app origins. Keep credentials out of client bundles.
4. In Supabase Auth enable email confirmation and the email provider. Set Site URL to APP_URL, allow APP_URL/auth/callback and keep the standard confirmation URL in signup, recovery and magic-link templates. Configure SMTP. Enable Google with its client credentials and register the Supabase callback shown in the provider configuration with Google.
5. Restart Next.js. Live mode reads real hubs, so an empty project will have no sample data. Use a real address to register. Open the newest email link in the same browser profile that requested it for PKCE. Check /home, /notifications and sign-out. Repeat with a magic link and Google. Test password recovery in the same browser, submit a new password within ten minutes and verify the previous password fails.

## Foundation files

- src/app/layout.tsx, globals.css, icon.svg, components and public/community.png supply the responsive navigation, original artwork, local typography, theme controls, accessible dialog and button components.
- src/app/page.tsx and hubs provide the landing page, preview carousel and basic search. src/components/member-shell.tsx renders joined hubs, recent post titles and notification types for authenticated members.
- src/app/[screen], api/auth and auth/callback implement account screens, form handlers and PKCE exchange. src/lib/auth.ts shares Zod rules. src/messages/en.ts contains English interface copy.
- src/proxy.ts handles token refresh and CSP. src/server verifies the user again before identity-scoped database transactions. The auth limiter uses keyed hashes for email and IP buckets. Outside Vercel one shared local bucket applies. Configure trusted proxy handling before using another host.
- The root contains TypeScript, Next.js, Tailwind, shadcn, PostCSS, Prettier, ESLint and Playwright settings.

## Verify

Run these commands after installing dependencies with npm ci. Keep port 3000 free for the test server.

```sh
npm run lint
npm run check
npm test
npm run build
npx playwright install chromium
WECONNECT_DEMO=1 npm run e2e
```

The suite includes SQL permission checks, Vitest validation and Playwright journeys. To use installed Google Chrome, set CHROME=1 alongside WECONNECT_DEMO=1.

## Hosted reminder delivery

The optional scheduled endpoint in vercel.json requires CRON_SECRET (at least 32 characters), RESEND_API_KEY, REMINDER_FROM and the server-only Supabase service role key. The worker claims due deliveries and retries failed sends. Check scheduler support and configure a verified sender before deployment.

## Remaining work

Production checks include file scanning, live provider integration, concurrency tests, cursor pagination, complete localization and accessibility and performance audits. The implementation is intended for review and local evaluation before deployment.
