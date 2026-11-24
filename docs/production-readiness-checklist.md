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

### In progress / not verified

- AI Organizer is authenticated and quota-protected in local code. Web tests exit 0; confirm frontend entitlement behavior and error feedback on real clients.
- Web enrichment helper and route are local and untested. In particular, verify production Cloudflare behavior, connection-level SSRF protection and local development behavior; do not assume DNS preflight alone prevents rebinding.
- Quota RPC exists in the live database; all four local AI handlers are wired to it. Application changes have not been deployed. SQL functional/concurrency checks and targeted quota test output remain outstanding.
- Supabase edge enrichment now fails closed on DNS failures in local code, but connection-level DNS rebinding protection is not verified. Deno test command failed to execute; edge changes are not deployed.
- Support ownership regression passed in web suite; cross-account integration testing and stronger guest receipt capabilities remain follow-up items.
- Admin role checks, account deletion orchestration, payout settlement, billing routes and referral handlers received initial source review. Verify role/audit writes atomically, owner self-deletion recovery, payout ledger transitions, replay/settlement, abuse quotas, and upstream timeout behavior. No complete privilege or finance certification yet.
- Download metadata now uses public GitHub API and a 120-second cache; verify production cache behavior, rate limits, real release history and redirect compatibility. The current resolver covers the latest 30 published/listed releases.
- Legacy digest preview now displays sample data only; no tracked application caller was found for its retired POST endpoint. Real reminder sending remains in the scheduled Supabase function; audit dispatcher authorization and consent separately.

### Next action

1. Finish connection-level SSRF protection and persistent public-enrichment rate limits; verify guest/client compatibility and both deployed runtimes. Cloudflare docs describe strictly-public global fetch routing; Supabase DNS preflight alone does not establish connection pinning.
2. Run isolated AI quota and database regression tests with observable output; verify concurrency across separate database sessions and actual production RPC behavior. Obtain approval for TypeScript check and Deno tests.
3. Review remaining public handlers (billing entitlement/prices, platform/status) and complete privileged finance/account/admin audits. Address payout ledger atomicity, provider timeouts and abuse/rate limits, transactional admin audit writes and owner recovery.
4. Audit Supabase functions, RLS/grants and cross-account access. Then review native clients/extensions and release builds using the checklist. Commit each independent fix locally.

## P0 — Launch blockers

### Remote AI

- [x] Integrate quota RPC into `/api/ai/organize`, `/api/ai/ios`, `/api/ai/android`, and `/api/ai/search`.
- [x] Count every paid upstream provider attempt in the four inspected routes, including Gemini retry/fallback and alternative providers; share the same account quota across platforms (local source verified; database/concurrency tests tracked separately).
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
| Web AI routes | Local hardening committed | Four routes inspected; all provider attempts quota-gated, bounded JSON, web suite exit 0; isolated quota tests and production verification pending |
| Web enrichment | Initial review | Initial patch written; runtime and abuse controls unverified |
| Supabase quota migration | Permission checks complete; regression fixture added | Version `20261124184435`; web suite exit 0, isolated quota output and separate-session concurrency verification pending |
| Supabase enrichment | Initial hardening committed | DNS fail-closed and redirect/size checks; Deno command execution failed; rebinding protection unverified |
| Web support API | Ownership flaw fixed | Web regression passed; real cross-account test and guest receipt review pending |
| Remaining web API routes | Inventory and substantial first-pass review | Initial source review of account/admin/billing/referral/download/digest handlers; billing entitlement/prices and platform/status pending; deeper dependencies and tests remain |
| Supabase database/functions | Pending comprehensive review | Inspect policies, grants, RPCs, migrations and edge functions |
| Admin and account | Initial source review | Mutation limits/auth ordering hardened; transactional audit, owner recovery, deletion lifecycle and explicit role tests pending |
| Billing and referral settlement | Initial source review | Webhook/purchase body bounds and Google timeouts; finance replay, atomic ledger and abuse checks pending |
| Email digest | Legacy endpoint remediated | Client sends disabled; static preview tests passed; scheduled dispatcher audit pending |
| Releases and downloads | Initial hardening verified by tests | Published metadata and asset identity; no privileged token; live cache/download smoke tests pending |
| Mobile, extensions, CI | Pending comprehensive review | Inspect first-party sources and run tests |

## Web API review queue (34 tracked handlers)

Review status is not an access certification. Paths below are relative to `laterbox-web/src/app/api/`; review route code, dependencies, callers and tests.

| Area | Routes | Status |
| --- | --- | --- |
| Account | account/delete; account/role | Initial handlers and deletion helper read; session/deletion lifecycle/owner recovery tests pending |
| Admin | admin/dashboard; admin/operations; admin/users/[id] | Initial source review and mutation bounds committed; role/audit transaction and denial tests pending |
| AI | ai/android; ai/ios; ai/organize; ai/search | Initial quota/auth/body hardening committed; deeper schema/privacy and tests pending |
| Billing | billing/apple/link; billing/apple/verify; billing/apple/webhook; billing/checkout; billing/entitlement; billing/google/verify; billing/portal; billing/prices; billing/webhook; billing/whop/webhook | Eight handlers reviewed and bounded; entitlement/prices and deeper provider/replay/ownership verification pending |
| Downloads and releases | download/[filename]; releases; version | Read all; release/download hardening committed, regression passed; production cache/history smoke tests pending |
| Referrals | earn/code; earn/connect/callback; earn/connect; earn; earn/settle; earn/validate | Initial handlers read; referral business logic, signed OAuth state dependencies, quota and payout atomicity pending |
| Jobs | emails/unseen-digest | Legacy manual email sending removed; static preview tested; scheduled notification dispatcher deeper review pending |
| Enrichment | enrich | Initial SSRF patch committed; production verification pending |
| Health and status | health; system-status; platform/status | health and system-status read; inspect privileged upstream usage and fallback status accuracy; platform/status pending |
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

## Blockers and open decisions

- RelayOS failed to execute/authorize the Supabase CLI migration command earlier; used the connected Supabase plugin instead.
- The tracked web API inventory was subsequently obtained with git grep (34 handlers). Continue source review in bounded batches.
- Production web deployment uses Cloudflare Workers. The initial web fetch implementation must be reviewed and tested for this runtime; do not treat it as complete.
- The initial remote AI limits are launch defaults, not a measured cost model. Tune them against actual provider pricing, budgets and legitimate usage.
- Guest enrichment access policy and limits need explicit implementation and compatibility testing.
- Web npm test exited successfully after AI, support, email, billing, admin and release/download changes. Output was truncated before the isolated quota-test lines; targeted tsx command requires local approval. Deno test failed to execute (RelayOS INVALID_ARGUMENT). No exhaustive audit, cross-platform release builds, or production smoke tests have been completed.

- Separate TypeScript no-emit check is blocked by RelayOS command authorization. Obtain local approval and verify the production build.
- Cloudflare compatibility flag documentation supports public global fetch routing, but deployment config and real runtime still need verification. Supabase enrichment still needs connection-level rebinding defense and both endpoints need public abuse limits.
- Admin mutation audit rows and payout/commission transitions are currently separate writes; review transactional RPCs before closing those gates.
