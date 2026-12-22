# Security review for Phase 1

**Status** — database foundation under test. Keep it off production until the integration gates below pass.

## Trust boundaries

Treat browser claims, rich text, links, filenames, IDs and realtime events as untrusted. Anonymous and authenticated roles have read policies and no application table write grants. The no-login weconnect_api role has limited column grants and access to scoped commands. Worker tables deny ordinary access. Administrative access to reports does not imply inbox or résumé access. Use a separate audited process for reviewing a reported private message.

Create a dedicated server login through secret management with NOINHERIT, NOBYPASSRLS and membership only in weconnect_api. Do not deploy with a database owner login. Keep wc outside PostgREST exposed schemas. Never grant weconnect_api to authenticated, anon or authenticator. The backend connection is trusted to assert identity. A compromised server credential can impersonate users.

For every request, verify the Supabase session and check permissions in the API first. On a single pooled transaction, SET LOCAL ROLE weconnect_api and set request.jwt.claim.sub through parameterized set_config with the local flag true. Derive it exclusively from the verified subject. Use an empty subject for visitors. Do not accept SQL, role names or actor IDs from clients. Roll back on any failure. Test connection reuse across identities. Security-definer routines have fixed search paths and explicit checks. Review EXECUTE grants on every new routine.

## Controls to complete before launch

- Validate inputs with shared strict Zod schemas. Validate Origin and CSRF token on cookie mutations. Restrict OAuth redirects, rotate recovery tokens and enforce a nonce-based CSP. Require MFA for administrators. Use independent IP and account limits for login, publishing, links, reports and messages. Apply tighter limits for new accounts. The migration supplies tables, not an active rate limiter.
- Render sanitized Markdown with raw HTML disabled. Restrict URL schemes, block private network addresses and redirects in link previews, cap downloads, check reputation and reject duplicate spam. Never send private URLs or message bodies to analytics.
- Validate actual file signatures and decoded images, enforce size, purpose and owner, reject active formats, scan PDFs, strip image metadata, re-encode and require alt text. Generate unique paths server-side. Never overwrite a signed object. Only a trusted worker may insert files metadata. Run wc.can_sign in the viewer's restricted transaction before issuing a short-lived URL for the exact path. Check for existing broad Storage policies. Signed links can be forwarded until expiry.
- Revalidate profile, membership, file and notification visibility after bans, consent changes and removal. Public content can be read while signed out. Hidden profiles still leave author IDs on published contributions. Keep addresses and online meeting links in event_access. Do not put confidential details in public location text or notification previews.
- Limit admin access to the minimum needed. Retain audit records, log failed authentication and permission denials outside rolled-back transactions and redact identifiers. Define résumé deletion, data export, backup retention, owner transfer and abuse-evidence procedures before accepting real users.
- Test a real Supabase project with two independent sessions for seat contention, concurrent moderation, membership revocation, token expiry, Realtime visibility including deletes, bucket access, user provisioning, service-role isolation and rollback behavior. Check every role and policy for allowed and denied operations. The embedded suites sample these paths and cannot establish full coverage.
