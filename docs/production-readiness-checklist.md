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

- [x] Apply non-forced compatible dependency remediation; restore dev dependencies with `npm ci --include=dev`; production re-audit confirms 0 critical, 0 high, 3 moderate; web test command exit 0. Commit `581050f0`. Full build, updated typecheck and remaining development-tool findings pending.

### In progress / not verified

- AI Organizer is authenticated and quota-protected in local code. Web tests exit 0; confirm frontend entitlement behavior and error feedback on real clients.
- Web enrichment helper and route are local and untested. In particular, verify production Cloudflare behavior, connection-level SSRF protection and local development behavior; do not assume DNS preflight alone prevents rebinding.
- Quota RPC exists in the live database; all four local AI handlers are wired to it. Application changes have not been deployed. SQL functional/concurrency checks and targeted quota test output remain outstanding.
- Supabase edge enrichment now fails closed on DNS failures in local code, but connection-level DNS rebinding protection is not verified. Web enrichment has Cloudflare per-IP (10/minute) and per-location (300/minute) binding limits in local configuration, not deployed. Edge function rate limiting and a shared global abuse ceiling remain pending. Deno test command failed to execute; edge changes are not deployed.
- Support ownership regression passed in web suite; cross-account integration testing and stronger guest receipt capabilities remain follow-up items.
- Admin role checks, account deletion orchestration, payout settlement, billing routes and referral handlers received initial source review. Verify live transactional role RPC and owner self-deletion recovery, payout ledger transitions, replay/settlement, abuse quotas, and upstream timeout behavior. No complete privilege or finance certification yet.
- Download metadata now uses public GitHub API and a 120-second cache; verify production cache behavior, rate limits, real release history and redirect compatibility. The current resolver covers the latest 30 published/listed releases.
- Legacy digest preview now displays sample data only; no tracked application caller was found for its retired POST endpoint. Real reminder sending remains in the scheduled Supabase function; audit dispatcher authorization and consent separately.

### Next action

1. Complete post-upgrade typecheck and production/OpenNext builds; production dependency audit now reports 0 critical/high and 3 moderate (glob/minimatch/OpenNext). Review remaining dev-inclusive findings (12 total, 3 high) and build-tool compatibility; do not force a downgrade.
2. Review and apply the two pending Supabase migrations in deployment order after explicit authorization, preserving their migration history. Both RPCs were confirmed absent in the live catalog. Keep automatic payout processing disabled until settlement/reconciliation checks pass.
3. Verify connection-level SSRF protection, rate limiting and runtime behavior for the web Worker and Supabase Edge enrichment. Verify Deno tests, global limits, multi-session DB concurrency, and account/notification/storage isolation.
4. Resolve lint baseline and complete native iOS/macOS/Android audits, release builds, cross-platform smoke tests, and operational gates. No GitHub push or application deployment without authorization.

## P0 — Launch blockers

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
| Web AI routes | Hardened and unit-tested | Header API keys, circuit breaker, input/date sanitization, prompt-injection guards, output ID/enum filtering (`026d5cb5`); 13/13 AI tests + `tsc` pass; multi-session DB concurrency and live deployment pending |
| Web enrichment | Hardened and SSRF-tested | Public URL checks, Cloudflare limits, shared deadline, fixed YouTube embed regex, `public-fetch.test.ts` (`49605b8b`, `e2fd8b7f`); production Cloudflare smoke test pending |
| Supabase quota migration | Permission checks complete; regression fixture added | Version `20261124184435`; PGlite fixture passes in full `npm test` (235/235); multi-session concurrency verification pending |
| Supabase edge functions | Hardened and Node-verified | `extension-connect` (`80055d46`), `attachment-storage` (`6eca3b9f`), `capture`/`notifications`/`delete-account` (`064cb184`), `enrich-url` (`098d4711`); Edge tests wired into CI (`64d44931`); local Deno & live Edge deploy pending |
| Web support API | Ownership flaw fixed | Web regression passed; real cross-account test and guest receipt review pending |
| Remaining web API routes | All 34 handlers inspected | Added `billing/prices` cache (`e2d819ac`), `system-status` 503 honest fallback (`e2d819ac`), `billing/entitlement` & `platform/status` & `health` inspected; deeper integration tests remain |
| Supabase database/functions | Live security advisor + local atomic RPC migrations | All 45 public tables RLS enabled; local migrations `20261124220000` (atomic payout finalization) and `20261124220500` (transactional role audit) verified in PGlite, pending remote authorization; deep policy audit pending |
| Reader export | Initial hardening committed | Allowlisted HTML, escaped text, public URL references, media domain boundaries and regression fixture; legacy stored data/native renderers pending |
| Admin and account | Hardened and unit-tested | Sole-owner self-deletion guard, service-key check/timeout, affiliate audit rows, 404/401/403 denial tests (`7fade726`); remote apply of `20261124220500` pending |
| Billing and referral settlement | Hardened and PGlite-tested | Paddle webhook 401/503/400 status codes (`f36cbf3d`), `affiliate_finalize_payout` atomic RPC + timeouts + run caps (`a021a60c`), Earn body bounds (`e2d819ac`); remote apply of `20261124220000` pending |
| Email digest | Legacy endpoint remediated | Client sends disabled; static preview tests passed; scheduled dispatcher `notifications` constant-time secret added (`064cb184`) |
| Releases and downloads | Initial hardening verified by tests | Published metadata and asset identity; no privileged token; live cache/download smoke tests pending |
| Middleware, CI, Extensions | Audited and hardened | Strict CORS scheme + security headers (`9e68c5e9`), CI Edge tests + `contents: read` (`64d44931`), `laterbox-extension` typecheck + 73/73 tests pass; native iOS/macOS/Android builds pending |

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

## Blockers and open decisions

- Local Deno CLI (`deno`) is not installed in this environment; Edge Function changes were verified using Node runtime checks, TypeScript transpile diagnostics, and wired into GitHub Actions (`.github/workflows/release.yml`).
- Two additive local Supabase migrations (`supabase/migrations/20261124220000_atomic_payout_settlement.sql` and `supabase/migrations/20261124220500_transactional_admin_role_audit.sql`) are PGlite-verified and awaiting explicit user authorization before applying remotely. Live catalog confirmed both RPCs absent. Admin dashboard now requires the transactional role RPC, so migrations must precede application deployment.
- `npm audit --omit=dev` in `laterbox-web` reports 16 advisories (2 critical in `next@16.2.11`, 8 high including `body-parser`/`brace-expansion`/`undici`, 6 moderate including `glob`/`minimatch`). Upgrading `next` / `@opennextjs/cloudflare` requires validating OpenNext compatibility rather than running `npm audit fix --force`.
- `laterbox-web` ESLint (`npm run lint`) still fails on pre-existing lint errors in untouched UI/utility files (`94 errors, 94 warnings` baseline).
- Native iOS, macOS, and Android source audits, builds, and UI tests remain pending, along with live Cloudflare production smoke tests, multi-session quota concurrency tests, and Supabase leaked-password protection settings.

- Fresh production dependency audit successfully executed after RelayOS approval: `npm audit --omit=dev --json` and `npm audit --omit=dev` both exited 1 due to unresolved advisories. Confirmed critical affected packages: `next@16.2.11` (recommended `16.4.6`) and `proxy-addr@2.0.7` (GHSA-jqcg-44mw-7w3h; compatible audit fix available). OpenNext Cloudflare 1.20.2 and OpenNext AWS 4.1.0 declare Next peer range `>=15.5.21 <16 || >=16.2.11`; this permits 16.4.6 but does not prove runtime compatibility. Do not force the audit's suggested OpenNext 0.3.0 downgrade. Report output truncated; rerun after upgrades. Targeted upgrade completed and committed; production re-audit reports 14 findings (1 critical, 7 high, 6 moderate), with Next.js no longer flagged. Non-forced audit fix completed; reinstalled development dependencies and reran production audit: 3 moderate only, no critical/high. Remaining glob/minimatch warnings in OpenNext chain would require incompatible downgrade according to npm. Dev-inclusive install reports 12 findings (3 high, 9 moderate); evaluate separately. Post-upgrade typecheck and production/OpenNext build pending.
