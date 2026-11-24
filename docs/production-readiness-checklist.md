# Laterbox — Production readiness and security checklist

**Last updated:** 2026-11-24  
**Release decision:** NO-GO — critical controls are not fully integrated or verified.  
**Working branch:** local `main`  
**Repository:** `/Users/chastedjaziri/Documents/GitHub/laterbox`  
**Remote policy:** do not push to GitHub or deploy application code without explicit authorization. Additive Supabase migrations may be applied with the user's authorization; record their exact version and verification evidence.

## How to maintain this file

- Mark a checkbox complete only when its stated acceptance criteria have been met. A written patch is not a verified fix.
- For each task, record the files changed, test command/result, migration version (if applicable), and local commit SHA. Never record secrets, tokens, private customer data, or sensitive diagnostic output.
- Work one independent logical change at a time. Update this tracker, run relevant tests, and commit the change locally before proceeding to the next logical change.
- Preserve unrelated working-tree changes. Follow the repository's `AGENTS.md` and existing changelog conventions.
- If blocked, document the exact failure and next action; leave the checkbox unchecked.
- Review every relevant first-party source and configuration file where feasible. Exclude generated outputs, dependencies, binaries and secret values; audit their configuration and dependency manifests separately.
- Resume at the first unchecked P0 item below. Update the status and evidence after each meaningful step.

## Current checkpoint

### Completed / directly verified

- [x] Locate and access the local checkout using RelayOS.
- [x] Confirm the local branch is `main`; no remote push or application deployment performed.
- [x] Inspect the five reported web API routes and confirm the initial security findings.
- [x] Add an API-hardening entry to `CHANGELOG.md`.
- [x] Write initial AI Organizer authentication and Pro-entitlement checks; update the web caller to send a bearer token.
- [x] Write initial web public-URL validation and bounded fetch helper; wire the enrichment route to it.
- [x] Create and apply Supabase migration `20261124184435_remote_ai_quota` to the LaterBox project; save the matching SQL in the local migration directory.
- [x] Verify quota-table RLS and grants: anonymous read and authenticated insert denied; anon/authenticated RPC execution denied; service-role RPC execution allowed.

### In progress / not verified

- AI Organizer changes are local and untested. Confirm frontend behavior, entitlement handling and error feedback.
- Web enrichment helper and route are local and untested. In particular, verify production Cloudflare behavior, connection-level SSRF protection and local development behavior; do not assume DNS preflight alone prevents rebinding.
- Quota RPC exists in the live database but is not yet wired into the four web AI routes. No provider quota enforcement is active merely because the migration exists.
- Initial changes remain uncommitted as of the last verified `git status --short --branch`.

### Next action

1. Wire the shared quota into every remote AI provider attempt, including retries and fallback providers. Fail closed if quota checking is unavailable; return HTTP 429 with Retry-After when exhausted.
2. Add tests for authorization, quota exhaustion and provider-call prevention. Verify the migration's behavior and concurrent requests, not just privileges.
3. Finish SSRF and public-enrichment abuse protection, including the Supabase edge function, guest and authenticated callers, and deployment-runtime verification.
4. Continue through the remaining P0 gates, then P1 and P2. Make independent local commits as each logical fix is verified.

## P0 — Launch blockers

### Remote AI

- [ ] Integrate quota RPC into `/api/ai/organize`, `/api/ai/ios`, `/api/ai/android`, and `/api/ai/search`.
- [ ] Count every paid upstream provider attempt, including Gemini retry/fallback and alternative providers; prevent bypass by switching platforms.
- [ ] Verify rolling limits of 10 attempts/minute, 100/24 hours and 1,500/30 days; test concurrency, expiry, and account isolation.
- [ ] Fail closed on quota database errors; return 429 and Retry-After for quota exhaustion.
- [ ] Verify unauthenticated, invalid-token, expired-token, free/unentitled and revoked-entitlement requests do not reach AI providers.
- [ ] Bound request bytes before JSON parsing, validate schemas and item fields, bound input and output tokens, cap batches, and enforce provider timeouts.
- [ ] Add a configurable global AI spending/usage circuit breaker and verify administrative feature kill switches.
- [ ] Validate structured model responses, IDs, allowed actions and prompt-injection handling; never allow generated output to bypass ownership checks.
- [ ] Verify all AI clients handle 401/403/413/429/503 and offline/on-device fallbacks correctly.
- [ ] Verify AI privacy and retention configuration for all providers; minimize data sent.

### URL enrichment and external fetches

- [ ] Review every server-side user-influenced fetch, including redirects, oEmbed, images and reader extraction.
- [ ] Validate web enrichment authentication/public-access policy, HTTP(S) only, no credentials, allowed ports, normalized hostnames, IPv4/IPv6 special-use addresses, and DNS resolution.
- [ ] Prevent DNS rebinding using a connection-level public-egress guarantee or validated address pinning; verify actual Cloudflare production runtime and safe failure in local development.
- [ ] Fix fail-open DNS behavior in `supabase/functions/enrich-url/index.ts`; verify safe DNS and connection behavior at every redirect, including oEmbed.
- [ ] Bound total request duration, redirect count, bytes streamed, decompressed response size and concurrent outbound requests.
- [ ] Add persistent public-enrichment abuse limits; enforce trusted IP/account keys without trusting spoofable forwarded headers.
- [ ] Verify guest mode, web, iOS, macOS, Android and extension URL capture behavior; never block local saving when enrichment is unavailable.
- [ ] Verify extracted HTML, metadata and URLs cannot cause XSS, dangerous navigation or unintended privileged fetches.
- [ ] Add SSRF regression tests for private/special-use IPs, DNS failures, redirects, rebinding defenses, timeouts and oversized responses.

### Authentication, authorization and data isolation

- [ ] Inventory every API route and edge function; record intended access (public, owner, paid, admin, provider webhook, internal).
- [ ] Verify protected routes validate user identity server-side and enforce ownership; no trust in client-supplied user IDs or editable metadata.
- [ ] Audit Supabase exposed tables, views, storage policies and functions: RLS, grants, service-role access, security-definer search paths and execution privileges.
- [ ] Test account A versus account B isolation across items, notes, collections, search index, attachments, notifications, billing and referrals.
- [ ] Review account deletion, sign-out, token/session revocation, stale sessions, account linking, OAuth redirects, passkeys, OTP and recovery.
- [ ] Audit administrator role checks and all admin actions; test ordinary user denial.
- [ ] Verify extension capture/session endpoints use scoped, revocable credentials and enforce ownership.
- [ ] Verify private attachments, signed URLs, upload/download permissions and entitlement/storage enforcement.

### Billing, financial integrity and privileged jobs

- [ ] Verify Whop and Apple/Google billing webhook authenticity, event parsing, replay handling and idempotency.
- [ ] Verify subscriptions, grace periods, cancellations, refunds and entitlement expiration cannot be forged by clients.
- [ ] Verify referral attribution, unique code handling, self-referral prevention, commission eligibility and duplicate payouts.
- [ ] Verify scheduled settlement, notification and digest jobs require trusted internal authentication and are idempotent.
- [ ] Verify account deletion cannot corrupt billing or payment records; confirm retention policy.

### Secrets and deployment

- [ ] Review tracked files and Git history for accidental credentials without printing values; rotate exposed secrets if found.
- [ ] Verify service-role keys, AI/provider keys, webhook secrets and signing material remain server-side.
- [ ] Verify production deployment environment, origin and host routing, TLS, CORS, CSP, security headers and cache policy.
- [ ] Audit public health/status endpoints for sensitive diagnostics and unauthorized internal actions.
- [ ] Audit CI permissions, build/release workflows and artifact integrity.
- [ ] Verify production database backup availability and recovery procedure.
- [ ] Run relevant dependency/security scans and resolve critical/high exploitable findings.

## P1 — Reliability, abuse prevention and business logic

### Web and shared backend

- [ ] Review all first-party web API handlers, middleware, server libraries and database migrations; track reviewed paths.
- [ ] Review authentication and billing UI, navigation, settings, accessibility and error states.
- [ ] Validate support, registration/OTP, search, downloads, webhooks and other public endpoint throttling and resource limits.
- [ ] Check request size limits, schema validation, timeouts, safe error responses and cache controls consistently.
- [ ] Verify offline-first local writes, sync queue ordering, tombstones, conflict resolution, pagination, duplicates and retries.
- [ ] Verify free/paid storage limits, upload size restrictions, quota recovery and downgrade behavior.
- [ ] Verify collections, archived/deleted items, saved searches, scheduling, time zones and date boundaries.
- [ ] Verify notification timing, duplicate suppression, opt-out, email delivery and background jobs.
- [ ] Review rendering of user-controlled HTML/Markdown, URLs, embeds, images and filenames.
- [ ] Review web dependency manifests, lockfiles, lint/type checks and test coverage.

### iOS and macOS

- [ ] Review first-party Swift sources, entitlements, project settings, privacy manifests and app extensions.
- [ ] Verify Keychain/session storage, sign-out cleanup, guest migration, account switching and device revocation.
- [ ] Verify synchronization and conflict logic across platforms, local database migrations and offline recovery.
- [ ] Verify capture/share/quick-save, URL schemes, deep links, shortcuts and attachment handling.
- [ ] Verify remote AI quota error handling and on-device AI fallback.
- [ ] Verify notification authorization and scheduling; background and terminated-app behavior.
- [ ] Verify subscription access and App Store compliance; test on supported OS/device versions.
- [ ] Run native unit/UI tests and release builds where available; record failures and fixes.

### Android

- [ ] Review first-party Kotlin sources, manifest, Gradle dependencies and release settings.
- [ ] Verify secure token storage, account switching, permissions, exported components and deep links.
- [ ] Verify local database, migration, sync queue, offline behavior and cross-account isolation.
- [ ] Verify capture/share intents, attachments, notifications and remote AI quota handling.
- [ ] Run Android unit/instrumentation tests and release build; record failures and fixes.

### Browser extensions

- [ ] Review Chrome/Safari manifests, content/background scripts, messaging and permission scope.
- [ ] Verify sender/origin checks, token storage, connection/session revocation and capture authorization.
- [ ] Validate handling of arbitrary pages, selected text, HTML, URLs and embedded content.
- [ ] Verify extension build, browser compatibility, offline/guest capture and account switching.

## P2 — Operational readiness

- [ ] Add sanitized monitoring and alerting for auth failures, 429s, AI usage/spend, enrichment failures and background job failures.
- [ ] Verify performance and load behavior under concurrent requests and slow upstream dependencies.
- [ ] Establish incident response, rollback and feature disable procedures.
- [ ] Check privacy policy, terms, data deletion/export, permission disclosures and store listing accuracy.
- [ ] Verify release versions, changelog, production configuration and smoke test matrix.
- [ ] Record known non-blocking issues with owners and follow-up actions.

## Final release gates

- [ ] Every P0 item resolved with evidence.
- [ ] P1 risks resolved or explicitly accepted with rationale.
- [ ] Security regression tests and relevant database tests pass.
- [ ] Web type-check, lint, unit/integration tests and production build pass.
- [ ] iOS, macOS and Android release builds and required tests pass.
- [ ] Chrome and Safari extension builds and critical flow tests pass.
- [ ] End-to-end cross-platform account, capture, sync, billing, quota and deletion flows pass.
- [ ] Production monitoring, backup/recovery and rollback verified.
- [ ] All intended changes committed locally; working tree reviewed; no secrets included.
- [ ] User reviews release evidence and explicitly authorizes production deployment.

## Review coverage log

| Area | Coverage | Evidence / next step |
| --- | --- | --- |
| Web AI routes | Initial review | Four remote AI routes inspected; quota wiring pending |
| Web enrichment | Initial review | Initial patch written; runtime and abuse controls unverified |
| Supabase quota migration | Permission checks complete | Version `20261124184435`; functional and concurrency tests pending |
| Supabase enrichment | Initial review | DNS fail-open behavior confirmed; fix pending |
| Remaining web API routes | Inventory started | Enumerate and inspect every handler |
| Supabase database/functions | Pending comprehensive review | Inspect policies, grants, RPCs, migrations and edge functions |
| Mobile, extensions, billing, CI | Pending comprehensive review | Inspect first-party sources and run tests |

## Work log

| Date | Task | Result | Commit |
| --- | --- | --- | --- |
| 2026-11-24 | Initial API audit and local changes | Organizer auth, initial SSRF helper, frontend token handling and changelog written; untested | Pending |
| 2026-11-24 | Remote AI quota migration | Applied to LaterBox; local SQL saved; RLS/grants verified; route integration pending | Pending |
| 2026-11-24 | Production checklist | Created to preserve handoff and resume state | Pending |

## Blockers and open decisions

- RelayOS failed to execute/authorize the Supabase CLI migration command earlier; used the connected Supabase plugin instead.
- A broader route enumeration attempt hit the tool-call limit. Continue in bounded batches.
- Production web deployment uses Cloudflare Workers. The initial web fetch implementation must be reviewed and tested for this runtime; do not treat it as complete.
- The initial remote AI limits are launch defaults, not a measured cost model. Tune them against actual provider pricing, budgets and legitimate usage.
- Guest enrichment access policy and limits need explicit implementation and compatibility testing.
- No exhaustive file audit, full test suite, release build, or local security-fix commit has yet been verified.
