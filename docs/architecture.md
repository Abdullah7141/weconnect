# weconnect architecture

## Request and data flow

```mermaid
flowchart TD
  B[Browser] -->|HTTPS| N[Next.js App Router on Vercel]
  B -->|Sign-in and verification| A[Supabase Auth]
  N -->|Validate session| A
  N --> Z[Origin, CSRF, rate limits, Zod, role checks]
  Z --> D[Server-only transaction adapter]
  D -->|Restricted role and transaction-local identity| P[(Supabase Postgres with RLS)]
  P -->|Authorized subscriptions| R[Supabase Realtime]
  R --> B
  Z -->|Validate bytes and request authorization| F[Isolated file service]
  F -->|Private object and short signed URL| S[Supabase Storage]
  P --> Q[Delivery queue]
  Q --> W[Scheduled Edge Functions]
  W --> E[Resend]
  W -->|In-app alerts| P
  N -->|Scrubbed errors| X[Sentry]
  B -->|Public page counts| Y[Plausible]
```

The migrations implement the database portion. The application, worker, deployment and observability boxes describe subsequent phases.

## Stack decisions

| Layer | Choice and rationale |
|---|---|
| Rendering | Next.js App Router and strict TypeScript on Vercel. Server-render public hubs, profiles, events and jobs. Use client islands for the editor, votes and chat. Never share a session-dependent cache entry. |
| UI | Tailwind CSS, shadcn/ui, Plus Jakarta Sans and Inter. Use indigo and amber tokens, system theme, keyboard focus, reduced motion and logical CSS properties. next-intl holds English messages and locale formatting. |
| Identity | Supabase Auth with verified email/password, Google and magic links. Supabase SSR session refresh keeps server and client identity consistent. Verify identity server-side for each mutation. |
| Data | Supabase PostgreSQL plus postgres.js in the Node runtime, using the pooler with prepared statements disabled. A single transaction can write a post and all poll options while respecting deferred constraints. |
| Realtime | Supabase Realtime for comments, notifications and messages. Use user JWTs and narrow filters. Re-fetch authorized rows after reconnect or membership changes. |
| Files | Supabase Storage, private bucket and isolated server signer. A file path is an identifier, never proof of permission. |
| Search | English tsvector GIN indexes on hubs, users, posts, jobs and events. pg_trgm helps autocomplete names. If latency warrants Typesense or Meilisearch, replicate via an outbox and reauthorize returned IDs in PostgreSQL before rendering titles or snippets. |
| Email | Supabase Auth mail through configured SMTP. Scheduled Supabase Edge Functions and Resend handle digests and reminder delivery. |
| Quality | Embedded PostgreSQL for fast SQL regressions, real Supabase for integration, Vitest for TypeScript domain rules, Playwright and axe for journeys and accessibility. Sentry handles redacted failures. Plausible measures public traffic. |

## Application tree by phase

The Phase 1 files exist in this package. The following tree reserves locations for implementation in Phases 2–5.

```text
weconnect/
  src/
    app/
      (public)/
        page.tsx
        hubs/[slug]/{page.tsx,posts/[post]/page.tsx}
        people/[username]/page.tsx
        events/[id]/page.tsx
        jobs/[id]/page.tsx
        {terms,privacy,guidelines}/page.tsx
      (auth)/{sign-in,sign-up,verify,forgot-password,reset-password}/page.tsx
      auth/callback/route.ts
      (member)/
        {onboarding,home,messages,notifications,saved,settings,analytics}/page.tsx
        messages/[id]/page.tsx
        hubs/new/page.tsx
        hubs/[slug]/{settings,compose,events/new,jobs/new,analytics}/page.tsx
        jobs/[id]/applications/page.tsx
      {hubs,people,events,jobs,search}/page.tsx
      admin/{users,reports,hubs,analytics}/page.tsx
      api/{uploads,downloads,calendar,search}/route.ts
      layout.tsx  error.tsx  not-found.tsx  sitemap.ts  robots.ts  opengraph-image.tsx
    components/{ui,shell,editor,feed,forms}/
    features/{auth,profiles,hubs,posts,events,jobs,messages,moderation,analytics}/
    lib/{schemas,permissions,ranking,i18n,supabase}/
    server/{session,db,queries,commands,storage,security}/
    messages/en.json
  supabase/
    migrations/  tests/  functions/{reminders,digests,uploads}/
  scripts/seed.ts
  tests/{unit,e2e}/
  docs/
```

Use a stable ID prefix in the post URL followed by a cosmetic title slug. Public SEO includes only publicly readable records. Resolve the viewer first for private pages, return an indistinguishable 404 for forbidden content and exclude private records from sitemaps, JSON-LD, previews and indexing.

## Data contracts

- Auth insertion provisions a hidden profile, private settings and an account record. The email stays in Auth. The contact function evaluates explicit sharing settings. Role title and industry become mandatory at onboarding completion. Skill slots enforce a 15-skill maximum.
- Hub type governs joining. The owner row and member count are trigger-maintained. Pending members cannot read private content. Moderators use scoped commands. Owners appoint staff. Admin grants and company verification require privileged operational review.
- Use one transaction for a poll and its options. Post edits record the previous version. Votes update counters by delta. Lock and removal checks protect replies. Store Markdown as untrusted text and sanitize on display.
- Paginate with a bounded limit and a signed cursor containing scope, filter hash, sort key and ID. For newest posts use the tuple comparison (created_at,id) less than the previous last pair in descending order. Freeze the reference time per ranking session. Derive hot from age-decayed score and controversial from vote volume and balance. Never reveal individual ballots.
- Events store UTC instants plus the organizer's IANA timezone. Serialize RSVPs on the event row. Cancellation promotes the first eligible waitlisted person. Reminder rows have distinct keys by recipient, event, offset and channel. Workers must recheck membership, RSVP and preferences before sending.
- Separate the job listing from applications and file metadata. The verified company badge requires a match with the approved company. Suspicious keywords change status to flagged. Only the applicant and current verified posting employer can read an application.
- A direct conversation contains exactly two counterpart IDs. A non-mutual request allows one text message until accepted. Blocking stops delivery. Read timestamps remain private. Explicit disclosure of receipts requires a later opt-in check.
- Use aggregates for hub owners. Current activity counts distinct contributors to posts and comments. Going measures RSVPs, not checked-in attendance. Collect actual attendance separately before reporting attendance rates.
- Feature flags default off. Plan metadata describes future entitlements. Rate limits and spam controls still apply independently of billing.

## Assumptions to confirm before launch

1. The display name is **weconnect**. The production domain, OAuth callback origins and sender domain remain unset.
2. Public discovery includes the name, rules, owner ID, description, tags, location and count of private hubs. Never place invite codes or sensitive material in that metadata.
3. Membership is independent across parent and child hubs. Only parent owners or admins create children. A child can be public.
4. Users can join before verification. Publishing and community contributions require a confirmed address. Unverified sessions may report abuse.
5. Profiles start hidden. Opting into work discovery gives verified recruiters profile access and permission to initiate contact. Email and location have separate consent.
6. Only administrators can approve company domains. Approval should require company authorization beyond mailbox control.
7. Endorsements require a visible post and reply between the two current hub members. One endorsement per skill and pair.
8. Owners must transfer or close owned hubs before deleting their accounts. Retention windows and jurisdiction-specific legal text need approval before launch.
