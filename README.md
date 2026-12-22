# weconnect · Phase 3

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

1. Follow [database setup](docs/database.md) on a fresh development Supabase project. Apply all seven SQL migrations in order. An existing Phase 2 database needs migrations 006 and 007. Run the rollback-only tests on an empty local instance. Review [security boundaries](SECURITY.md).
2. Using a privileged psql session, create the server login with the following commands. Set its password interactively and store the resulting URI privately. Never run the app as postgres or service_role.

```sql
create role weconnect_web login noinherit nobypassrls;
grant weconnect_api to weconnect_web;
\password weconnect_web
```

3. Copy .env.example to .env.local. Set APP_URL to the exact browser origin, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY from your project, DATABASE_URL to the restricted login's PostgreSQL URI and AUTH_SECRET to a fresh output of openssl rand -hex 32. Require certificate-verified TLS for remote databases. Set SUPABASE_SERVICE_ROLE_KEY only on the server for private Storage upload and signing. Use HTTPS for hosted app origins. Keep credentials out of client bundles.
4. In Supabase Auth enable email confirmation and the email provider. Set Site URL to APP_URL, allow APP_URL/auth/callback and keep the standard confirmation URL in signup, recovery and magic-link templates. Configure SMTP. Enable Google with its client credentials and register the Supabase callback shown in the provider configuration with Google.
5. Restart Next.js. Live mode reads real hubs, so an empty project will have no sample data. Use a real address to register. Open the newest email link in the same browser profile that requested it for PKCE. Check /home, /notifications and sign-out. Repeat with a magic link and Google. Test password recovery in the same browser, submit a new password within ten minutes and verify the previous password fails.

## Foundation files

- src/app/layout.tsx, globals.css, icon.svg, components and public/community.png supply the responsive navigation, original artwork, local typography, theme controls, accessible dialog and button components.
- src/app/page.tsx and hubs provide the landing page, preview carousel and basic search. src/components/member-shell.tsx renders joined hubs, recent post titles and notification types for authenticated members.
- src/app/[screen], api/auth and auth/callback implement account screens, form handlers and PKCE exchange. src/lib/auth.ts shares Zod rules. src/messages/en.ts contains English interface copy.
- src/proxy.ts handles token refresh and CSP. src/server verifies the user again before identity-scoped database transactions. The auth limiter uses keyed hashes for email and IP buckets. Outside Vercel one shared local bucket applies. Configure trusted proxy handling before using another host.
- The root contains TypeScript, Next.js, Tailwind, shadcn, PostCSS, Prettier, ESLint and Playwright settings.

## Verify

Run npm run lint, npm run check, npm test and npm run build. For preview tests leave credentials unset, stop other servers on port 3000 and run npx playwright install chromium followed by npm run e2e. With installed Google Chrome use CHROME=1 npm run e2e. Tests cover public pages, form behavior, route protection, mobile search, cross-origin rejection, critical axe findings, SQL rules and validation. They do not contact real identity providers.

Phase 4 adds events, jobs, resources, messaging, global search, moderation queues and dashboards.
