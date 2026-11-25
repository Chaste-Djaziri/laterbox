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

- [x] Commit the four initial security changes independently on local main: `2e3481d0`, `dda16f89`, `17046778`, `d60220ab`.
- [x] Wire shared quota RPC into all four remote AI routes; charge each provider attempt, including organizer retries and iOS alternative-provider fallback. Commit `8bd13d7f`.
- [x] Add bounded JSON reader to remote AI routes; return 400/413 on invalid/oversized requests; add quota and body regression tests.
- [x] Fix support-ticket ownership bypass; restrict ID-based lookups to guest-owned tickets while account-owned tickets require their verified owner. Regression test passed; commit `d8e7d352`.
- [x] Inventory 34 web API handlers using tracked-source search.
- [x] Write initial Supabase enrichment fail-closed DNS, URL/redirect validation, request/response bounds and regression tests. Commit `fb06f5e6`; runtime tests pending.

- [x] Disable legacy client-triggered email delivery; retain a static sandboxed preview. Verify scheduled notification dispatcher is a separate implementation. Regression tests passed; commit `7920bb3f`.
- [x] Bound billing and webhook request bodies before parsing or signature verification; add Google upstream timeouts. Webhook size/UTF-8 tests passed; commit `0b48851b`.
- [x] Authenticate admin operations before parsing mutation input, enforce owner/manage scopes, and cap all admin mutation bodies. Web suite exit 0; commit `3d291797`.
- [x] Add local PostgreSQL quota regression fixture for minute/day/30-day limits, expiry, privileges and account isolation. Web suite exit 0; isolated output unavailable; commit `903fa9ac`.
- [x] Eliminate privileged GitHub credential use on public release/download paths; enforce real asset identity, published-only downloads, safe filenames and Android pause. Regression passed; commit `7509d8f6`.

- [x] Inspect live Supabase security advisors and catalog: RLS enabled on all 45 public tables; 16 anonymously executable privileged functions initially flagged.
- [x] Apply and mirror migration `20261124195910_restrict_privileged_rpc_and_installation_ownership`; revoke anonymous notification/entitlement RPC grants and client grants on nine trigger functions; fix atomic installation ownership check and bound token/subscription input. Sampled grants verified; advisor anonymous warnings reduced from 16 to 3. Commit `bfe24ec5`.
- [x] Add Cloudflare web enrichment per-IP and per-location rate-limiting bindings, bounded JSON and shared upstream fetch deadline. Local code and tests committed (`49605b8b`); live Worker behavior pending.
- [x] Replace reader export's unsafe HTML reconstruction with escaped text and allowlisted markup, validate media URL references and provider domain matches; add regression fixture. Web suite exit 0; isolated output truncated. Commit `8329f30c`.
- [x] Harden `supabase/functions/extension-connect/index.ts`: prevent `request_id` overwrite via `merge-duplicates`, enforce atomic conditional approval (`user_id=is.null&used_at=is.null&expires_at=gt.now`), bound bodies (8 KiB) and secrets (32–256 chars), constant-time `secret_hash` verification, 10s timeouts, and `no-store` headers. Verified in Node; commit `80055d46`.
- [x] Harden `supabase/functions/attachment-storage/index.ts` and `_shared/auth.ts`: restrict extensions to `/^[a-z0-9]{1,16}$/` and validate R2 prefixes, remove wildcard CORS fallback on untrusted origins, force `ResponseContentDisposition: attachment` on signed GETs, bound bodies (16 KiB), constant-time service-key check, and 10s/15s timeouts. Deletion test (4/4) and TS diagnostics passed; commit `6eca3b9f`.
- [x] Harden `supabase/functions/capture/index.ts`, `notifications/index.ts`, and `delete-account/index.ts`: 256 KiB bounded JSON and strict `http(s)` media/favicon URL validation on capture, constant-time `NOTIFICATION_DISPATCH_SECRET` check, and 20s timeout on `delete-account`. Node verification and TS diagnostics passed; commit `064cb184`.
- [x] Harden `supabase/functions/enrich-url/index.ts` and `laterbox-web/src/app/api/enrich/route.ts`: fix `siteName` expression and YouTube regex, enforce exact domain suffix boundaries in `classifyByDomain`, reject private/non-public extracted metadata URLs, share oEmbed deadline, add edge per-IP/global rate limiter, and add `public-fetch.test.ts`. Commits `098d4711`, `e2fd8b7f`.
- [x] Harden Remote AI routes (`ai/organize`, `ai/search`, `ai/ios`, `ai/android`) and `remote-ai-quota.ts`: move Gemini API key from URL query string to `x-goog-api-key` header, add `REMOTE_AI_GLOBAL_DISABLED` and optional `AI_GLOBAL_LIMIT` circuit breaker, sanitize inputs/dates, add prompt-injection guards, and filter outputs against input item IDs and allowed enums. 13/13 AI tests passed; commit `026d5cb5`.
- [x] Harden public `billing/prices`, `system-status`, and `earn/*` endpoints: add 5-minute Whop catalog cache/singleflight + 8s timeout, remove `system-status` false-healthy fallback (return 503 `unknown` when unconfigured/failing) + 60s cache, bound Earn JSON bodies (4 KiB), remove `GET /api/earn/code` profile-creation side effect, and add 15s Whop OAuth timeouts. Commit `e2d819ac`.
- [x] Fix Paddle webhook auth/config status codes (`401`/`503`/`400`) in `billing/webhook/route.ts` and create atomic payout finalization migration `20261124220000_atomic_payout_settlement.sql` + `earn/settle` timeouts and per-run caps (`EARN_MAX_PAYOUTS_PER_RUN`, `EARN_MAX_PAYOUT_CENTS_PER_RUN`). PGlite and route tests passed; commits `f36cbf3d`, `a021a60c`.
- [x] Protect sole platform owner from self-deletion in `api/account/delete`, require `SUPABASE_SERVICE_ROLE_KEY` and 20s timeout in `delete-account.ts`, audit `affiliate_status` mutations and log audit failures in `admin/*`, and add transactional role-audit migration `20261124220500_transactional_admin_role_audit.sql`. PGlite and route tests passed; commit `7fade726`.
- [x] Tighten `laterbox-web/src/middleware.ts` CORS origin matching to require exact scheme, add `Vary: Origin`, and apply baseline security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`). Wire Edge security tests into `.github/workflows/release.yml` and narrow workflow permissions to `contents: read`. Commits `9e68c5e9`, `64d44931`.
- [x] Audit `laterbox-extension/` manifests, background worker, bridge, popup, and sidepanel: 0 `innerHTML`/unsafe DOM sinks found; strict `sender.id` and HTTPS origin checks verified; `npm run typecheck` and `73/73` extension tests passed.
- [x] Run full `laterbox-web` verification (`npx tsc --noEmit` exit 0; `npm test` 235/235 passing) and `npm audit --omit=dev` (16 advisories recorded in Blockers).

- [x] Wire admin/dashboard role mutation to the transactional role RPC; enforce owner authorization inside the database function, serialize target assignments, reject null roles, and preserve protected owners. Expanded PGlite regression passed; `npm test` exit 0; commit `ddcceec7`. Live migration not yet applied.

- [x] Upgrade Next.js and ESLint config to 16.4.6; local production dependency re-audit no longer flags Next.js or its bundled PostCSS, and `npm test` exit 0. Commit `71287671`. Subsequent transitive updates resolved `proxy-addr`; production build remains open.

- [x] Apply non-forced compatible dependency remediation; restore dev dependencies with `npm ci --include=dev`; production re-audit confirms 0 critical, 0 high, 3 moderate; web test command exit 0. Commit `581050f0`.
- [x] Verify post-upgrade web builds (`laterbox-web`): `npx tsc --noEmit` exit 0, `npm run build` (Next.js 16.4.6, 70/70 static pages) exit 0, `npx opennextjs-cloudflare build` (`@opennextjs/cloudflare` 1.20.18, `.open-next/worker.js` generated) exit 0.
- [x] Complete dependency security remediation: `laterbox-web` dev-inclusive `npm audit` confirms 0 critical, 0 high, 3 moderate build-time advisories (`32db6679`, `npm test` 235/235 + `npm run build` pass); `laterbox-extension` `npm audit` confirms 0 vulnerabilities (`02151d82`, `npm run typecheck`, `73/73` tests, `npm run build` pass).
- [x] Apply authorized live Supabase migrations (`20261124220000_atomic_payout_settlement.sql`, `20261124220500_transactional_admin_role_audit.sql`) to project `ltjisrgldssqskcylcbj`; verify `migration list --remote`, `pg_proc` (`SECURITY DEFINER`, `search_path=""`, `service_role`-only execute grants), `affiliate_program_settings` (`enabled=true`, `automatic_payouts=false`), and `db advisors --remote` (0 new warnings).
- [x] Complete live DB security audit (`45/45` public tables RLS-enabled, 0 views in `public`, empty `storage.buckets`, owner + parent-item RLS policies verified); create local-only defense-in-depth grant-tightening migration `20261124224000_revoke_unused_client_grants_and_retired_rpc.sql` (`96cfbee9`, awaiting remote authorization) and PGlite cross-account isolation + concurrent quota test `rls-isolation.db.test.ts` (`a3dcd997`, full web suite `236/236` passing).
- [x] Complete native iOS, macOS, and Android source/config security audits and remediate concrete P0/P1 client bugs: Android `http`/`https` scheme enforcement for browser intents, WebView previews, and remote PDF downloads (`1e92c5ba`); iOS `LaterBoxAPIService.deleteAccount` Bearer header fix (`"******"` → `"Bearer \(token)"`) + regression test (`c5262035`); iOS `HTMLContentView` JS/navigation restriction and `WebViewEmbed` scheme check (`8641d0a5`). Verified `LaterBoxMac` Debug build (`** BUILD SUCCEEDED **`) and full `laterbox-iosTests` (`107/107` passing on `iPhone 18 Pro` simulator).

### In progress / not verified

- **P0 App Store rejection (2026-11-25, macOS 1.0 build 12, guideline 2.1(a): Apple sign-in/sign-up fails).** Native Apple authentication implemented locally with nonce and Supabase id-token exchange, Mac entitlement and upload profile/signature checks. Commit `cc9e8bf6`. Unsigned arm64 Release build passed; initial signed Release build failed due to missing profile capabilities, but the signed Release build retry on 2026-11-25 exited 0. App Store distribution profile/signature and real Apple account authentication still require verification. Live Supabase auth logs showed 3 Apple authorization redirects without matching Apple callback in the filtered results; original cause not conclusively established. Verify Apple capability, provider Client IDs and regenerated Mac App Store distribution profile; exercise new and returning Apple users, Hide My Email, cancellation, logout/relaunch on a signed release before submission. No remote push/deploy.

- iOS session credentials moved to one device-only Keychain record, legacy preferences removed, account/endpoint binding enforced, and stale refresh completions rejected (`f986e73a`). Signed iPhone 18 Pro simulator unit-test command exited 0 on 2026-11-24; real-device behavior and overlapping refreshes remain to be verified.

- AI Organizer is authenticated and quota-protected in local code. Web tests exit 0; confirm frontend entitlement behavior and error feedback on real clients.
- Web enrichment helper and route are local and untested in live Cloudflare runtime. Verify production Cloudflare behavior, connection-level SSRF protection and local development behavior; do not assume DNS preflight alone prevents rebinding.
- Quota RPC exists in the live database and `20261124220000`/`20261124220500` are live; application code changes remain unpushed and undeployed. Multi-session live concurrency checks remain outstanding.
- Supabase edge enrichment now fails closed on DNS failures in local code, but connection-level DNS rebinding protection is not verified. Web enrichment has Cloudflare per-IP (10/minute) and per-location (300/minute) binding limits in local configuration, not deployed. Edge function rate limiting and a shared global abuse ceiling remain pending. Deno test command failed to execute locally; edge changes are not deployed.
- Support ownership regression passed in web suite; cross-account integration testing and stronger guest receipt capabilities remain follow-up items.
- Download metadata now uses public GitHub API and a 120-second cache; verify production cache behavior, rate limits, real release history and redirect compatibility.
- Legacy digest preview now displays sample data only; real reminder sending remains in the scheduled Supabase function; audit dispatcher authorization and consent separately.
- Local DB migration `20261124224000_revoke_unused_client_grants_and_retired_rpc.sql` (`96cfbee9`) is verified in PGlite and awaits explicit user authorization before remote push.
- Native gaps tracked for follow-up: verify iOS Keychain behavior on real devices and overlapping refreshes; Android `./gradlew` builds/tests could not run locally because no Java Runtime is installed on this host.

### Next action

1. Request authorization to apply `20261124224000_revoke_unused_client_grants_and_retired_rpc.sql` remotely, review the 3 anon / 7 auth function warnings and 24 no-policy service tables, and configure Supabase Auth leaked-password protection.
2. Address Step 6–8 gates: resolve `laterbox-web` baseline ESLint errors (`94 errors, 94 warnings`), run Android unit/release build in an environment with JDK 17, verify iOS Keychain migration on a real device, verify Cloudflare rate-limiting/SSRF/Edge Functions in staging/production, and complete full E2E smoke tests.
3. No GitHub push or application deployment until all launch gates pass and the user explicitly authorizes release.

## P0 — Launch blockers

- [ ] Resolve macOS App Store 2.1(a) rejection: validate signed native Apple signup/sign-in on real hardware and archive with correct entitlements (see checkpoint above).

### Remote AI

- [x] Integrate quota RPC into `/api/ai/organize`, `/api/ai/ios`, `/api/ai/android`, and `/api/ai/search`.
- [x] Count every paid upstream provider attempt in the four inspected routes, including Gemini retry/fallback and alternative providers; share the same account quota across platforms (local source verified; database/concurrency tests tracked separately).
- [ ] Verify rolling limits of 10 attempts/minute, 100/24 hours and 1,500/30 days; test concurrency, expiry, and account isolation.
- [x] Fail closed on quota database errors; return 429 and Retry-After for quota exhaustion.
- [ ] Verify unauthenticated, invalid-token, expired-token, free/unentitled and revoked-entitlement requests do not reach AI providers.
- [x] Bound request bytes before JSON parsing, validate schemas and item fields, bound input and output tokens, cap batches, and enforce provider timeouts.
- [x] Add a configurable global AI spending/usage circuit breaker and verify administrative feature kill switches.
- [x] Validate structured model responses, IDs, allowed actions and prompt-injection handling; never allow generated output to bypass ownership checks.
- [ ] Verify all AI clients handle 401/403/413/429/503 and offline/on-device fallbacks correctly.
- [ ] Verify AI privacy and retention configuration for all providers; minimize data sent.

### URL enrichment and external fetches

- [x] Add local Worker per-IP rate limit (10/minute) and per-location ceiling (300/minute), bounded request body, and one upstream deadline across retries and oEmbed; web test command exit 0 (`49605b8b`). Production binding smoke test and global/edge limits pending.
- [x] Construct reader HTML from escaped text and approved elements, reject unsafe URL references, validate provider response fields and domain boundaries (`8329f30c`). Existing web reader skips raw HTML; legacy data and other renderers still require review.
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

- [x] Inspect live public-table RLS coverage: all 45 tables have RLS enabled; no missing-RLS tables.
- [x] Narrow anonymous access to notification/entitlement RPCs and client access to nine trigger functions; verified catalog grants and advisor warning reduction (migration `20261124195910`).
- [x] Fix notification installation upsert ownership race and bound token/subscription size in live migration; concurrent integration regression tests remain pending.
- [ ] Test notification installation ownership under simultaneous registrations, device re-registration, account revocation and authenticated polling; validate push provider endpoint constraints and transport combinations.
- [ ] Review remaining privileged function warnings (3 anonymous, 7 authenticated after migration), preserving legitimate helpers and managed system triggers. Review 24 no-policy tables against intended service-only access.
- [ ] Enable Supabase leaked-password protection if supported by the plan, and verify password/rate-limit settings.
- [x] Restrict account-owned support ticket retrieval to verified owners; guest IDs may only retrieve guest-created tickets. Web regression passed (`d8e7d352`).
- [ ] Strengthen guest support receipt capability handling and review legacy local ticket ID storage.
- [ ] Inventory every API route and edge function; record intended access (public, owner, paid, admin, provider webhook, internal).
- [ ] Verify protected routes validate user identity server-side and enforce ownership; no trust in client-supplied user IDs or editable metadata.
- [ ] Audit Supabase exposed tables, views, storage policies and functions: RLS, grants, service-role access, security-definer search paths and execution privileges.
- [ ] Test account A versus account B isolation across items, notes, collections, search index, attachments, notifications, billing and referrals.
- [ ] Review account deletion, sign-out, token/session revocation, stale sessions, account linking, OAuth redirects, passkeys, OTP and recovery.
- [ ] Audit administrator role checks and all admin actions; test ordinary user denial.
- [ ] Verify extension capture/session endpoints use scoped, revocable credentials and enforce ownership.
- [ ] Verify private attachments, signed URLs, upload/download permissions and entitlement/storage enforcement.

### Billing, financial integrity and privileged jobs

- [x] Disable legacy web email endpoint that accepted arbitrary recipients/content/links/provider keys; preserve static preview and separate scheduled dispatcher. Regression tests passed (`7920bb3f`).
- [x] Bound public signed webhook payloads and authenticated billing bodies; verify UTF-8 signature input unchanged and oversized bodies rejected (`0b48851b`).
- [ ] Verify atomic payout/commission ledger transitions and reconciliation after partial writes; enforce provider timeouts and global payout guardrails before enabling automatic payouts.
- [ ] Verify Whop and Apple/Google billing webhook authenticity, event parsing, replay handling and idempotency.
- [ ] Verify subscriptions, grace periods, cancellations, refunds and entitlement expiration cannot be forged by clients.
- [ ] Verify referral attribution, unique code handling, self-referral prevention, commission eligibility and duplicate payouts.
- [ ] Verify scheduled settlement, notification and digest jobs require trusted internal authentication and are idempotent.
- [ ] Verify account deletion cannot corrupt billing or payment records; confirm retention policy.

### Secrets and deployment

- [x] Remove privileged GitHub credential usage from public release/download handlers; require published metadata and matching actual asset names/IDs, block Android assets, reject unsafe paths. Regression passed (`7509d8f6`).
- [ ] Verify unauthenticated GitHub rate limits, production caching, public release metadata and actual downloads (including manifest and older releases).
- [ ] Review tracked files and Git history for accidental credentials without printing values; rotate exposed secrets if found.
- [ ] Verify service-role keys, AI/provider keys, webhook secrets and signing material remain server-side.
- [ ] Verify production deployment environment, origin and host routing, TLS, CORS, CSP, security headers and cache policy.
- [ ] Audit public health/status endpoints for sensitive diagnostics and unauthorized internal actions.
- [ ] Audit CI permissions, build/release workflows and artifact integrity.
- [ ] Verify production database backup availability and recovery procedure.
- [x] Run relevant dependency/security scans and resolve critical/high exploitable findings (`laterbox-web` prod + dev-inclusive `npm audit`: 0 critical, 0 high, 3 moderate build-tool advisories; `laterbox-extension`: 0 vulnerabilities).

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
- [x] Migrate iOS session credentials to device-only Keychain and run signed simulator unit tests (migration/restoration/sign-out/account-switch fixtures; exit 0).
- [ ] Verify real-device Keychain/session storage, overlapping refreshes, sign-out cleanup, guest migration, account switching and device revocation.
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
| Web AI routes | Hardened and unit-tested | Header API keys, circuit breaker, input/date sanitization, prompt-injection guards, output ID/enum filtering (`026d5cb5`); 13/13 AI tests + `tsc` pass; multi-session DB concurrency and live deployment pending |
| Web enrichment | Hardened and SSRF-tested | Public URL checks, Cloudflare limits, shared deadline, fixed YouTube embed regex, `public-fetch.test.ts` (`49605b8b`, `e2fd8b7f`); production Cloudflare smoke test pending |
| Supabase quota migration | Permission checks complete; regression fixture added | Version `20261124184435`; PGlite fixture passes in full `npm test` (235/235); multi-session concurrency verification pending |
| Supabase edge functions | Hardened and Node-verified | `extension-connect` (`80055d46`), `attachment-storage` (`6eca3b9f`), `capture`/`notifications`/`delete-account` (`064cb184`), `enrich-url` (`098d4711`); Edge tests wired into CI (`64d44931`); local Deno & live Edge deploy pending |
| Web support API | Ownership flaw fixed | Web regression passed; real cross-account test and guest receipt review pending |
| Remaining web API routes | All 34 handlers inspected | Added `billing/prices` cache (`e2d819ac`), `system-status` 503 honest fallback (`e2d819ac`), `billing/entitlement` & `platform/status` & `health` inspected; deeper integration tests remain |
| Supabase database/functions | Live security advisor + authorized migrations applied + PGlite RLS suite | All 45 public tables RLS enabled, 0 views in `public`, empty `storage.buckets`. Applied `20261124220000` (atomic payout finalization) and `20261124220500` (transactional role audit) remotely and verified `pg_proc`/`advisors`. Drafted `20261124224000` (`96cfbee9`, awaiting authorization) and PGlite cross-account isolation test (`a3dcd997`); live search-index/advisor review pending |
| Reader export | Initial hardening committed | Allowlisted HTML, escaped text, public URL references, media domain boundaries and regression fixture; native iOS HTML/WebView previews hardened (`8641d0a5`) |
| Admin and account | Hardened, RPC live, unit-tested | Sole-owner self-deletion guard, service-key check/timeout, affiliate audit rows, 404/401/403 denial tests (`7fade726`); `20261124220500` applied live; iOS account deletion Bearer header restored (`c5262035`) |
| Billing and referral settlement | Hardened, RPC live, PGlite-tested | Paddle webhook 401/503/400 status codes (`f36cbf3d`), `affiliate_finalize_payout` RPC live (`20261124220000`, `automatic_payouts=false`), Earn body bounds (`e2d819ac`); live settlement smoke test pending |
| Email digest | Legacy endpoint remediated | Client sends disabled; static preview tests passed; scheduled dispatcher `notifications` constant-time secret added (`064cb184`) |
| Releases and downloads | Initial hardening verified by tests | Published metadata and asset identity; no privileged token; live cache/download smoke tests pending |
| Middleware, CI, Extensions | Audited, built, verified | Strict CORS scheme + security headers (`9e68c5e9`), CI Edge tests + `contents: read` (`64d44931`), `laterbox-extension` `02151d82` (`npm audit` 0 vulns, typecheck + 73/73 tests + vite build), `laterbox-web` `tsc` + Next 16.4.6 + OpenNext 1.20.18 + 236/236 tests pass |
| Native iOS, macOS, Android | Audited; key client fixes committed & Xcode verified | Fixed Android URL scheme enforcement (`1e92c5ba`), iOS account deletion Bearer header (`c5262035`), and iOS WebView/JS hardening (`8641d0a5`). `LaterBoxMac` Debug build succeeded; `laterbox-iosTests` 107/107 passed on `iPhone 18 Pro`. Tracked: iOS auth tokens in `UserDefaults` (`SyncCoordinator`), Android Gradle blocked by missing local JDK |

## Web API review queue (34 tracked handlers)

Review status is not an access certification. Paths below are relative to `laterbox-web/src/app/api/`; review route code, dependencies, callers and tests.

| Area | Routes | Status |
| --- | --- | --- |
| Account | account/delete; account/role | Reviewed and tested (`7fade726`); sole-owner self-deletion blocked (409); session/deletion lifecycle live tests pending |
| Admin | admin/dashboard; admin/operations; admin/users/[id] | Reviewed and tested (`3d291797`, `7fade726`); 404/401/403 regression + PGlite role-audit RPC ready (`20261124220500`) |
| AI | ai/android; ai/ios; ai/organize; ai/search | Hardened and tested (`8bd13d7f`, `026d5cb5`); header keys, circuit breaker, prompt/output sanitization; multi-session concurrency pending |
| Billing | billing/apple/link; billing/apple/verify; billing/apple/webhook; billing/checkout; billing/entitlement; billing/google/verify; billing/portal; billing/prices; billing/webhook; billing/whop/webhook | All 10 handlers reviewed; `prices` cached/bounded (`e2d819ac`), Paddle webhook status codes fixed (`f36cbf3d`), `entitlement` reviewed; live provider replay tests pending |
| Downloads and releases | download/[filename]; releases; version | Read all; release/download hardening committed, regression passed; production cache/history smoke tests pending |
| Referrals | earn/code; earn/connect/callback; earn/connect; earn; earn/settle; earn/validate | All 6 handlers reviewed and bounded (`e2d819ac`, `a021a60c`); atomic payout RPC `20261124220000` tested in PGlite, pending remote apply |
| Jobs | emails/unseen-digest | Legacy manual email sending removed; static preview tested; scheduled notification dispatcher secret hardened (`064cb184`) |
| Enrichment | enrich | SSRF patch, rate limits, embed fix, and regression tests committed (`17046778`, `49605b8b`, `e2fd8b7f`); production verification pending |
| Health and status | health; system-status; platform/status | All 3 handlers reviewed; `system-status` false-healthy fallback removed (503 `unknown` + 60s cache, `e2d819ac`) |
| Support | support | Initial ownership and rate-limit review; ownership regression passed |

## Work log

| Date | Task | Result | Commit |
| --- | --- | --- | --- |
| 2026-11-24 | Initial API audit and local changes | Changelog, organizer auth and public URL safeguards committed; runtime verification pending | 2e3481d0, dda16f89, 17046778 |
| 2026-11-24 | Remote AI quota migration | Applied to LaterBox; local SQL saved; RLS/grants verified; functional/concurrency checks pending | d60220ab |
| 2026-11-24 | Production checklist | Created and committed | d9f53adb |
| 2026-11-24 | Remote AI provider quotas and bounded JSON | Four local routes updated; npm test exit 0; targeted test output truncated | 8bd13d7f |
| 2026-11-24 | Support ticket isolation | Account ownership bypass fixed; regression visible in npm test output; suite exit 0 | d8e7d352 |
| 2026-11-24 | Edge URL enrichment hardening | DNS failures blocked, redirects revalidated, bodies bounded; Deno test command failed to execute | fb06f5e6 |

| 2026-11-24 | Legacy email send protection | Retired manual sending and preserved sandboxed sample preview; 2 tests passed | 7920bb3f |
| 2026-11-24 | Billing body and provider timeout protection | Apple/Paddle/Whop webhook, checkout, portal and purchase input limits; webhook regressions passed | 0b48851b |
| 2026-11-24 | Admin mutation protection | Authorization before body parsing and mutation bounds; web suite exit 0 | 3d291797 |
| 2026-11-24 | Database quota regression fixture | PGlite fixture added; full npm test exit 0; isolated test output truncated | 903fa9ac |
| 2026-11-24 | Public releases/downloads | Removed privileged credential use; published metadata/identity and pause regression passed | 7509d8f6 |

| 2026-11-24 | Live Supabase privilege audit and notification ownership | Migration applied and mirrored; sampled grants verified; all 45 tables RLS-enabled; advisor anon warnings 16 → 3, authenticated 16 → 7 | bfe24ec5 |
| 2026-11-24 | Web public enrichment limits | 10/minute/IP and 300/minute/location binding limits, bounded JSON, shared timeout; npm test exit 0 | 49605b8b |
| 2026-11-24 | Reader export and metadata security | Safe construction of HTML, URL validation, strict media provider matching; npm test exit 0; isolated regression output truncated | 8329f30c |
| 2026-11-24 | Extension connection security | Prevented `request_id` overwrite, atomic conditional approval, bounded JSON, constant-time secret check, timeouts | 80055d46 |
| 2026-11-24 | Attachment storage security | Alphanumeric extension enforcement, removed untrusted wildcard CORS, `attachment` download disposition, constant-time service check | 6eca3b9f |
| 2026-11-24 | Edge function input/auth hardening | Bounded capture JSON + media URL scheme check, constant-time notification secret, delete-account timeout | 064cb184 |
| 2026-11-24 | Edge and web enrichment hardening | Domain suffix boundaries, private metadata URL filtering, shared oEmbed deadline, edge throttling, web SSRF tests | 098d4711, e2fd8b7f |
| 2026-11-24 | Remote AI defense-in-depth | Header Gemini keys, global circuit breaker, prompt/input sanitization, strict output ID/enum filtering; 13/13 AI tests pass | 026d5cb5 |
| 2026-11-24 | Public pricing, status, and Earn bounds | Whop catalog cache/singleflight, honest 503 `system-status`, Earn bounded JSON, OAuth timeouts; 8/8 tests pass | e2d819ac |
| 2026-11-24 | Paddle webhook and atomic payout RPC | Explicit 401/503/400 webhook statuses; `affiliate_finalize_payout` migration + `earn/settle` timeouts and run guardrails | f36cbf3d, a021a60c |
| 2026-11-24 | Sole-owner guard and admin audit trail | Blocked sole-owner self-deletion (409), service-key/timeout check, affiliate audit log, transactional role-audit RPC | 7fade726 |
| 2026-11-24 | Middleware CORS/headers and CI | Exact scheme CORS check, `Vary: Origin`, security headers (`tsc` + 235/235 web tests pass); CI Edge tests + `contents: read` | 9e68c5e9, 64d44931 |

| 2026-11-24 | Transactional admin role wiring | Dashboard invokes owner-checked, serialized RPC; PGlite regression passed, web test command exit 0. Both pending RPCs absent from live DB, confirmed by read-only query | ddcceec7 |

| 2026-11-24 | Patched Next.js dependency | Next.js and ESLint config 16.4.6 installed; production audit 16 → 14 findings, 2 → 1 critical; npm test exit 0 | 71287671 |

| 2026-11-24 | Compatible dependency remediation | OpenNext 1.20.18, Wrangler 4.168.0, proxy-addr 2.0.8; clean reinstall including dev dependencies, web tests exit 0; production audit 3 moderate only | 581050f0 |
| 2026-11-24 | Production builds & complete dependency audit | `laterbox-web` `tsc --noEmit`, `next build` (16.4.6), and `opennextjs-cloudflare build` (1.20.18) pass; dev-inclusive web `npm audit` = 0 crit/high, 3 moderate (235/235 tests pass); `laterbox-extension` `npm audit` = 0 vulns (73/73 tests + build pass) | 32db6679, 02151d82 |
| 2026-11-24 | Live Supabase migrations & DB isolation audit | Applied `20261124220000` and `20261124220500` remotely (`ltjisrgldssqskcylcbj`); verified `pg_proc`/`advisors` (0 new warnings) and all 45 RLS tables; drafted local-only `20261124224000` grant tightening + PGlite isolation/quota suite (236/236 web tests pass) | 96cfbee9, a3dcd997 |
| 2026-11-24 | Native Android/iOS/macOS audits & fixes | Enforced `http`/`https` in Android links/previews (`1e92c5ba`); restored Bearer header in iOS `deleteAccount` + test (`c5262035`); disabled webpage JS & validated embeds in iOS WebViews (`8641d0a5`). `LaterBoxMac` builds cleanly; `laterbox-iosTests` 107/107 passed on `iPhone 18 Pro` | 1e92c5ba, c5262035, 8641d0a5 |

| 2026-11-24 | iOS session Keychain migration | Local implementation and regression fixtures committed; signed iPhone 18 Pro simulator unit-test run exit 0 after unsigned run exit 65 | f986e73a |

| 2026-11-25 | macOS Apple authentication rejection | Native Sign in with Apple, entitlement and upload checks; unsigned and signed Release builds exit 0; App Store distribution profile/signature and real-account validation pending | cc9e8bf6 |

| 2026-11-25 | macOS authentication options | Removed Google browser OAuth and standalone passkey login from macOS; email and native Apple remain. Existing sessions and shared account settings retained. Signed Release build exit 0; real Apple authentication pending | 3e330315 |

| 2026-11-25 | CI admin security test loader failure | GitHub job 139071518136: 235/236 tests passed; admin route test failed with ENOENT opening node:assert under Node 22/tsx. Replace builtin substitution with real test-only CJS fixture; local npm test and npx tsc --noEmit exit 0. CI rerun pending | 02db002e |

| 2026-11-25 | CI Edge Function type errors | Accept Request and Response in bounded reader; constrain DNS injection to A/AAAA. All five Edge Function entry points pass Deno check; full configured Deno test suite passes 58/58 via temporary npx runtime | bcce1494, 1bae0ae2 |
| 2026-11-25 | CI native sync regression | Isolate two remote-count tests from app-host coordinator; surface Swift Testing assertion failures in CI logs. Signed iPhone 18 Pro simulator unit suite exit 0; Python native preflight 22/22 | a080deda |
| 2026-11-25 | Independent platform build routing | Separate path-filtered automatic web, iOS, macOS and extension workflows; complete release assembly is explicitly dispatched. Platform routing 15/15 passed; broader local release tests require PyJWT, now explicitly installed in release planner CI | 6c795190 |

## Blockers and open decisions

- Edge Functions now verified locally through `npx --yes deno`: all five entry points type-check and all 58 configured Deno tests pass. Standalone Deno CLI is not installed; live deployment smoke tests remain pending.
- No Java Runtime (JDK 17) is installed in this environment; Android Gradle builds and unit tests (`./gradlew testDebugUnitTest`) are blocked locally and must run in Android Studio or CI before release.
- New local defense-in-depth migration `supabase/migrations/20261124224000_revoke_unused_client_grants_and_retired_rpc.sql` (`96cfbee9`) is verified in PGlite and awaits explicit user authorization before remote push. Authorized migrations `20261124220000` and `20261124220500` are already applied to the live database.
- `laterbox-web` dev-inclusive `npm audit` retains 3 moderate build-time advisories (`glob`/`minimatch` in the `@opennextjs/cloudflare` chain where `--force` would install incompatible `0.3.0`); 0 critical and 0 high findings remain. `laterbox-extension` `npm audit` is 0 vulnerabilities.
- `laterbox-web` ESLint (`npm run lint`) still fails on pre-existing lint errors in untouched UI/utility files (`94 errors, 94 warnings` baseline).
- Tracked native follow-up: iOS Keychain migration (`f986e73a`) passed the signed simulator unit-test command (exit 0) after the unsigned run failed (exit 65). Keychain write failures intentionally do not fall back to plaintext; users may need to sign in again. Verify real-device behavior and overlapping refreshes. Also remaining: live Cloudflare production smoke tests, multi-session quota concurrency tests, Supabase leaked-password protection settings, and end-to-end launch verification (Steps 6–9).
