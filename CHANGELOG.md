# Free extension and local library

- **[iOS / Release]** Advance the native release to 1.1.6 following Apple's approval of 1.1.5; keep the app and embedded extensions on matching marketing versions.

- **[Web / Dashboard Checkout]** Simplify `/checkout` into a full-screen, containerless two-step flow (Step 1: choose storage plan & billing cycle; Step 2: payment & optional referral code) matching the embedded Whop checkout canvas (`#ffffff` light / `#151518` dark) with the active app accent and native Whop Elements theme syncing.

- **[Web / Dashboard Plans page theme]** Fix unreadable dark-on-dark typography, bright dividers, and hardcoded green accents in `StoragePricingPage` so all three plan cards, billing toggle, vault slider, and value pillars use semantic light/dark theme tokens and the active app accent.

- **[Chrome extension / Capture]** Support detailed capture schedules and existing or new collections on connected accounts; preserve the idempotent extension outbox and account ownership checks.

- **[Authentication email]** Include the proposed origin-bound `OTP-Token` email header and explicit manual-copy guidance for clients that do not offer native code extraction.

- **[Authentication email]** Use the verified dedicated Resend sender and simpler, explicit one-time-password wording in HTML and text to improve email-client code recognition without changing OTP length or the LaterBox layout.

- **[Web / iOS / macOS authentication]** Use LaterBox’s branded Resend OTP email for sign-in, signup and resend on all three platforms; keep Supabase responsible for verifying codes and issuing sessions.

- **[Web / Cloudflare hosting]** Deploy `laterbox-dashboard` as its own Cloudflare Worker (`laterbox-dashboard` on `app.laterbox.dev`) with OpenNext, a production secret-sync/deploy script and Wrangler config, while `laterbox-web` keeps `laterbox.dev`, `www`, `docs` and `admin`.

- **[Web / Auth OTP sender subdomain]** Send login OTP emails from `LaterBox <noreply@auth.laterbox.dev>` (configurable via `RESEND_AUTH_FROM_EMAIL`) to isolate transactional auth reputation from the root `laterbox.dev` domain.

- **[Web / Custom Auth OTP Email]** Replace Supabase's built-in login magic-link OTP email delivery with a Resend-powered server route (`/api/auth/otp`), a containerless Gmail-recognized OTP HTML + plain-text template sitting directly on the light/dark canvas (swapping automatically to the white LaterBox logo in dark mode via `prefers-color-scheme: dark` and `[data-ogsc]`/`[data-ogsb]`), a live email preview endpoint (`/api/emails/auth-otp`), and synced Supabase fallback templates.

- **[Web / Custom Auth OTP Email]** Replace Supabase's built-in login magic-link OTP email delivery with a Resend-powered server route (`/api/auth/otp`), a containerless Gmail-recognized OTP HTML + plain-text template sitting directly on the light/dark canvas (swapping automatically to the white LaterBox logo in dark mode via `prefers-color-scheme: dark` and `[data-ogsc]`/`[data-ogsb]`), a live email preview endpoint (`/api/emails/auth-otp`), and synced Supabase fallback templates.

- **[Web / Dashboard item detail & notes theming]** Replace hardcoded light-only surfaces, white dividers, unreadable light badges, and fixed green accents across `ItemDetailView`, `NoteEditor`, `TaskGroupChecklist`, `ArticleReader`, and the embedded item detail toolbar with semantic theme tokens and the active app accent.

- **[Web / Dashboard theme variant]** Bind Tailwind CSS v4 `dark:` utilities to `data-laterbox-theme="dark"` so light-mode warning and status text never switches to dark-mode colors when the OS is in dark mode.

- **[Web / Dashboard tab & settings theming]** Add horizontal scroll indicators to Settings top tabs and replace remaining hardcoded green banners, icons, buttons, and accents across all Settings sub-pages and dashboard tab pages (`/today`, `/downloads`, `/tutorial`, `/earn`, `/help`) with the active app accent and light/dark theme tokens.

- **[Web / Dashboard Quick Capture theme]** Replace all hardcoded green borders, glow shadows, task callouts, checklist surfaces, and focus states in `QuickCaptureModal` with the active app accent and light/dark theme tokens.

- **[Web / Dashboard Quick Capture theme]** Replace all hardcoded green borders, glow shadows, task callouts, checklist surfaces, and focus states in `QuickCaptureModal` with the active app accent and light/dark theme tokens.

- **[Web / Dashboard sidebar scroll]** Add a mirrored top fade mask and clickable scroll-up arrow button when the sidebar rail can scroll back up.

- **[Web / Dashboard sidebar scroll]** Add a mirrored top fade mask and clickable scroll-up arrow button when the sidebar rail can scroll back up.

- **[Web / Dashboard settings layout]** Replace the secondary Settings sidebar with a horizontal top tab bar and expand Settings content to fill the full page width cleanly.

- **[Web / Dashboard settings layout]** Replace the secondary Settings sidebar with a horizontal top tab bar and expand Settings content to fill the full page width cleanly.

- **[Web / Dashboard sidebar theme]** Theme all sidebar navigation tabs, count badges, collections indicator, capture button, storage usage ring/popover, and cloud sync indicator to the active app accent with polished dark-mode contrast and hover states.

- **[Web / Dashboard selection theme]** Theme selected email table rows, checkboxes, and preview fades to the active app accent in both light and dark modes instead of fixed green tints.

- **[Web / Dashboard sidebar]** Add a bottom fade mask and clickable scroll-down arrow indicator when more navigation tabs exist below the visible sidebar rail.

- **[Web / Dashboard header alignment]** Vertically center the top header bar with the sidebar LaterBox logo and remove ghost spacing when no dashboard notices are shown.

- **[Web / Dashboard category tabs]** Theme the email table category tab icons, active underline indicator, active tab highlight, and count badges to the active app accent in both light and dark modes.

- **[Web / Dashboard seen items]** Dim seen items (both text and full row card surface) in light and dark modes so unread items stand out clearly.

- **[Web / Dashboard badges & theme]** Style email table tab count badges and collection folder badges with the active app accent theme and legible contrast in both light and dark modes.

- **[Web / Authentication]** Remove the Continue/Sign up with Apple option from the web login and signup form.

- **[Web / Dashboard dark mode]** Replace bright light-mode row dividers in the dark email table view with subtle dark-surface hairlines matching light mode.

- **[Web / Dashboard split]** Move the authenticated `(app)` dashboard into a standalone Next.js application under `laterbox-web/laterbox-dashboard` for independent multi-hosting on Vercel (`app.laterbox.dev`) without subdomain-routing middleware.

- **[iOS / CI]** Select an installed iOS 27.1+ SDK for both validation and TestFlight archiving, and preflight the actual SwiftUI Duo toolbar symbols before native compilation.

- **[macOS / Updates]** Replace the download-page shortcut with a native Mac App Store release checker, numeric version comparison, release notes, compatibility checks and honest unavailable/error states.

- **[iOS / Updates]** Check the public App Store release in the user's storefront, compare marketing versions, fix the download link, show real release notes and report lookup failures accurately.

- **[iOS / Multitasking]** Accept external drag-and-drop links, text, images and files into the Inbox with drop feedback, local-first saves and existing metadata enrichment and sync.

- **[iOS / Phone Duo]** Extend the adaptive grain background into mirrored side margins across the main tabs and item details, using window-aligned texture coordinates while keeping foreground content centered.

- **[iOS / Phone Duo]** Align the upright Inbox toolbar to the top-left corner with the logo, storage and capture controls in left-to-right order.

- **[iOS / Phone Duo]** Use the native top-right Inbox toolbar when the unfolded phone is upright, with the logo outermost, followed by storage and capture. Preserve the vertical rail in other Duo layouts.

- **[iOS / Share extension]** Adopt native Liquid Glass for share capture header, attachment and message controls, save and scheduling actions; use a translucent material canvas and preserve the existing capture flow and older iOS appearance.

- **[iOS / Authentication]** Present sign-in as a full-screen cover from Settings, Account, cloud storage and global app entry points, matching Welcome and preserving the adaptive Duo layout.

- **[iOS / Inbox]** Isolate Duo toolbar items into dedicated ToolbarContent and render the header controls as mounted views. Separate the root layout from navigation modifiers to address the remaining compiler type-check timeout.

- **[iOS / Inbox]** Split the Inbox scroll, search, and mailbox view builders into independent type-checking boundaries to resolve the Swift compiler timeout introduced by the Duo toolbar integration.

- **[iOS / Phone Duo]** Move Inbox logo, capture and storage actions to the native vertical toolbar in folded and unfolded layouts. Preserve pull-to-refresh and storage details; keep the standard phone header.

- **[iOS / Phone Duo]** Balance the folded authentication form around its native side rail, move Close/Back to that rail, and round only the unfolded image's outer left corners to follow the enclosure.

- **[iOS / Phone Duo]** Align the authentication photograph to the physical left half with equal outer spacing and center the form in the right half independently of the native sidebar.

- **[iOS / Phone Duo]** Move the authentication close and back control from the form header into the native vertical toolbar while preserving step navigation and the regular phone layout.

- **[iOS / Phone Duo]** Present authentication in two columns on expanded phones, with existing welcome photography on the left and a scrollable, compact sign-in form on the right. Keep the standard phone form unchanged.

- **[iOS / Phone Duo]** Use a circular background and outline for compact Keep, Archive and Inbox sidebar actions while retaining the regular toolbar layout.

- **[iOS / Item details]** Replace the solid note composer and divider with a floating native Liquid Glass surface, with a material fallback, aligned to the detail card and keyboard-safe on all iPhone layouts.

- **[iOS / Item details]** Hide empty Notes & Follow-ups and align populated notes and their entries to the full detail card width on all iPhone layouts.

- **[iOS / Phone Duo]** Move welcome Sign In into the native vertical toolbar on expanded phones, retaining the inline button on other layouts.

- **[iOS / Phone Duo]** Move Star and Keep (or Archive / Inbox) into the native vertical item-detail toolbar, using compact accessible actions alongside Back and More.

- **[iOS / Phone Duo]** Balance expanded phone content against the native side rail across tabs, pushed pages, welcome and sign-in, while preserving the full-bleed background and standard phone layouts.

- **[macOS / Authentication]** Simplify the native login and registration screens to email and Sign in with Apple; remove Google OAuth and the standalone passkey login entry point. Keep existing session restoration and cross-platform account credential management unchanged.

- **[macOS / Apple authentication]** Replace browser-based Apple sign-in with the native Apple authorization button and nonce-protected Supabase identity-token exchange. Add required signing entitlement and fail App Store upload if the provisioning profile or archive signature lacks it. Release compilation verified without signing; signed authentication testing remains required.

- **[Security / iOS sessions]** Move access and refresh tokens into a device-only Keychain record, migrate legacy preferences, isolate account and endpoint credentials, and reject stale refresh completions after session changes.

- **[Security / iOS WebViews]** Disable webpage JavaScript execution and untrusted navigations in HTML previews and restrict embedded web preview URLs to HTTP/HTTPS.

- **[Fix / iOS Account Deletion]** Restore the `Bearer` authorization header on `/api/account/delete` requests in `LaterBoxAPIService`.

- **[Security / Android]** Restrict external browser intents, embedded web previews, and remote PDF preview downloads to explicit `http`/`https` URLs.

- **[Security / Dependencies]** Apply compatible transitive security updates, including OpenNext, Wrangler and proxy-addr; production audit reports no critical or high findings, with three moderate build-tool advisories remaining.

- **[Security / Dependencies]** Upgrade Next.js and its ESLint configuration to 16.4.6 to resolve reported Next.js security advisories; retain the existing OpenNext adapter pending production build verification.

- **[Security / Administrator roles]** Route all staff role changes through the transactional role RPC, recheck owner authorization at mutation time, and serialize conflicting assignments.

- **[Security / Web headers & CORS]** Require exact scheme matches for trusted CORS origins, send `Vary: Origin`, and apply baseline security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, and `Strict-Transport-Security`).

- **[Security / Account & Administration]** Prevent the sole platform owner from self-deleting, enforce attachment-cleanup credential checks and timeouts, audit affiliate status updates, and add a transactional role-audit database RPC.

- **[Security / Earn settlement]** Add atomic payout finalization database RPC, enforce upstream transfer timeouts, and apply configurable per-run payout count and dollar guardrails.

- **[Security / Billing webhooks]** Return explicit 401, 503, and 400 status codes on Paddle webhook signature failures, missing secrets, and malformed JSON payloads.

- **[Security / Public APIs & Earn]** Cache public plan pricing and service status with upstream timeouts, remove false-healthy status fallbacks, bound Earn request bodies, and tighten Whop OAuth timeouts.

- **[Security / Remote AI]** Move Gemini API keys from query strings to request headers, add a global remote AI circuit breaker, harden prompt-injection and input sanitization, and strictly validate model outputs against request item IDs and allowed enums.

- **[Security / Web enrichment]** Fix YouTube embed identifier matching, encode favicon domain parameters, enforce no-store caching on enrichment responses, and add SSRF and redirect regression tests.

- **[Security / Edge enrichment]** Enforce domain suffix boundaries in URL classification, reject private or non-public extracted image and favicon destinations, share one timeout deadline with YouTube oEmbed, and add per-IP throttling.

- **[Security / Edge functions]** Bound capture request bodies, validate capture preview and favicon URL schemes, verify notification dispatch credentials in constant time, and enforce account-deletion upstream timeouts.

- **[Security / Attachment storage]** Restrict attachment extensions to alphanumeric values to block storage key traversal, remove wildcard CORS fallback for untrusted origins, force attachment disposition on signed downloads, bound request bodies, and verify service credentials in constant time.

- **[Security / Extension connect]** Prevent duplicate extension connection requests from overwriting existing approvals, bound request payloads and secrets, enforce atomic approval updates, and add constant-time secret verification.

- **[Security / Reader export]** Construct reader HTML from escaped content and allowlisted markup, restrict link and image destinations, validate oEmbed metadata, and match actual media-provider domains.

- **[Security / Public enrichment]** Add Cloudflare per-IP and per-location rate limits, reject unbounded JSON requests, and share a single deadline across HTML retries and oEmbed fetching.

- **[Security / Downloads]** Resolve public downloads from published GitHub release metadata, validate actual asset names and IDs, preserve paused Android distribution, and remove privileged GitHub credentials from public release/download requests.

- **[Security / Administration]** Authenticate staff before parsing operations requests, bound administrative mutation payloads and retain owner-only settings and role changes.

- **[Security / Billing APIs]** Bound signed webhook payloads and purchase verification, checkout and portal requests before parsing; preserve signed UTF-8 bodies and apply Google provider request timeouts.

- **[Security / Email reminders]** Remove legacy client-triggered email sending; only the scheduled notification dispatcher may deliver inbox digests. Keep a static, sandboxed preview.

- **[Security / Support tickets]** Restrict account-owned ticket retrieval to the verified owner, while preserving guest ticket lookup; bound ticket ID queries.

- **[Security / API hardening]** Restrict server-side URL enrichment to public destinations, validate redirects, and bound fetch resources; require verified accounts for remote AI and enforce shared server-side usage limits.

- **[iOS + Web / Website preview display and recovery]** Add persistent Show website preview images controls matching macOS Appearance; hide OG artwork without deleting metadata, recover missing link preview images with bounded device-side enrichment, and save resolved preview URLs through the existing offline-first item sync pipeline for reuse on other devices, including images newly resolved by macOS.

- **[iOS / Seen Inbox row visibility]** Remove the 68% opacity applied to seen Inbox items so row contents and swipe controls remain fully visible and interactive; keep the seen checkmark status indicator.

- **[Web / App Store banner cleanup]** Remove the custom App Store promotion banner above the marketing header while retaining the existing native Apple Smart App Banner integration via Next.js `metadata.itunes`.

- **[iOS / Create Item Liquid Glass navigation]** Apply native interactive Liquid Glass and haptic feedback to the Create Item header back button and multi-step previous button, preserving compatibility styling on older iOS versions.
- **[iOS + Web + macOS / Synced account accent color]** Save signed-in users' chosen accent in shared Supabase Auth user metadata; restore it across devices, offer color controls on Web and Mac, and replace fixed app-facing accent treatments with the shared theme while keeping guest mode local.

- **[iOS / Seen Inbox item avatars]** Replace the initial-letter avatar with a checkmark for previously viewed Inbox items, retaining original initials for unread items and theme-aware avatar styling.

- **[iOS / Library header accent color]** Replace the fixed green Library header logo asset with the existing vector Laterbox mark on the selected theme accent, ensuring the header matches customized Library category colors.

- **[iOS / Today accent consistency]** Make Today, Upcoming, and Someday empty-state icon backgrounds and symbols use the saved accent in both light and dark appearance instead of fixed green shades; retain semantic contrast and immediately reflect color changes.

- **[iOS / Customizable accent color]** Add an Appearance → Accent Color page with saved pastel presets and a custom color picker; make the shared accent resolve from persistent preferences and replace remaining hard-coded original green in interactive iOS surfaces so changes propagate through the app.

- **[iOS / Selected Returns tab contrast]** Keep selected Today, Upcoming and Someday tab icons, labels and counts dark against Laterbox's green Liquid Glass tint in both light and dark appearance.

- **[iOS / Single-surface Create Collection modal]** Remove the inset custom glass card and transparent duplicate sheet layer; present all form controls directly on one system-rounded, translucent sheet background with correct bottom-safe-area integration.

- **[iOS / Unified Liquid Glass Create Collection sheet]** Remove the grain panel and nested preview card backgrounds so the name, preview and icon picker sit directly on one rounded Liquid Glass modal, with subtle unselected icon tiles and older-iOS material fallback.

- **[iOS / Collection sheet curved bottom]** Give Create Collection a floating, fully rounded sheet surface with bottom corners inset to follow the iPhone silhouette and a transparent presentation backdrop, keeping its icon picker and actions intact.

- **[iOS / Library collection creation sheet]** Replace the New Collection alert with a themed slide-up sheet featuring collection name, icon selection, live preview and duplicate validation; persist the selected SF Symbol on the collection and display it on Library cards and collection details with Laterbox theme accent.

- **[iOS / About developer identity]** Update the About screen developer attribution from Chaste Djaziri to MiCorp and replace the independent-developer subtitle with organization branding.

- **[iOS / Pill-shaped search fields]** Match Home Inbox's fully rounded Liquid Glass search input on Today, Library category and collection detail pages, including capsule material fallback on older iOS.

- **[iOS / Library detail Liquid Glass]** Make the grid/list layout toggle and search input use native Liquid Glass across Library category and collection detail pages, with visible input cursor, accessible button sizing, and older-iOS material fallback.

- **[iOS / Library subpage navigation]** Apply native interactive Liquid Glass styling to Library category and collection detail back buttons, preserving navigation and haptic feedback with an ultra-thin material fallback.

- **[iOS / Inbox Liquid Glass search]** Make the Home Inbox search control and expanded search field native Liquid Glass pills, including the standalone Inbox variant, with compatible material fallback while preserving focus, cursor, and search behavior.

- **[iOS / Centered Home Inbox empty states]** Remove the boxed surface and border from Inbox Zero and other empty mailbox views, centering the icon, heading and subtitle within the remaining screen height while retaining the Inbox header and search controls.

- **[iOS / Centered Returns empty states]** Remove large background cards from empty Today, Upcoming, and Someday sections, centering the empty-state illustration and message within the available content height while retaining refresh and search behavior.

- **[iOS / Library collection action]** Move Create Collection into the Library header as an interactive Liquid Glass pill, remove the Library sync-status indicator and duplicate lower action, and preserve collection creation and haptic feedback.

- **[iOS / Expanded Today search Liquid Glass]** Give the expanded Returns search field a native Liquid Glass surface and replace the text Cancel action with a haptic circular glass close button, retaining the older-iOS material fallback.

- **[iOS / Today Liquid Glass controls]** Style Today, Upcoming and Someday switcher chips and the search action with native interactive Liquid Glass, selected accent tint and compatible material fallback, preserving existing haptics and accessibility.

- **[iOS / Today header layout]** Replace the Returns title and subtitle with the compact, horizontally scrollable Today / Upcoming / Someday segment switcher in the top header beside Search; remove the duplicate floating switcher and reduce unused space above the list.

- **[iOS / Sign-in Liquid Glass close control]** Use an interactive circular Liquid Glass close/back button on the native authentication page, with material fallback on older iOS versions and haptic feedback while retaining dismissal/navigation behavior.

- **[Web / Intelligent search]** Connect Inbox search, live previews and global search to the cross-platform Supabase full-text/fuzzy index, preserve instant local matches, and add optional Pro semantic AI ranking, query corrections and suggested searches with authenticated, debounced requests and offline fallback.

- **[Notifications / One-hour unread email]** Add Resend-powered, server-scheduled one-hour Inbox reminder emails with per-user grouped batches, one-per-arrival delivery ledger, retry and idempotency protection, Supabase Vault credential storage, and authenticated opt-out preferences. Existing Inbox backlog is excluded from initial rollout.

- **[iOS / Offline return reminders]** Schedule returns using system calendar notifications and repair future pending requests from the local item store on launch/foreground and after syncing. Keep overdue catch-up notifications on app launch; expose pending counts and repair in Settings.

- **[iOS / Home search focus layout]** Replace the Inbox logo, cloud storage and capture header with a pinned search input and filters while Home search is active; leave results scrolling underneath and restore the normal header on back.

- **[iOS / Inbox viewed items]** Keep newly viewed Inbox items below unviewed ones instead of promoting them when their read state updates; subtly dim viewed rows while preserving readability and interactivity.

- **[iOS / Returns semantic search]** Reuse the Home on-device semantic, typo-correction and Supabase search controller in Today, Upcoming and Someday, preserving section-specific results, existing instant matches and visible suggestion chips.

- **[iOS / Home search controls]** Use a high-contrast native text insertion caret and a haptic Liquid Glass back button in the expanded Home search bar, with a material fallback for older iOS versions.

- **[iOS / Search suggestion visibility]** Ensure suggested-search chips have explicit readable text colors in light and dark mode and suppress blank or non-printing model suggestions.

- **[iOS / Search retrieval and shared index]** Fix misspelled Home searches returning empty results, merge corrected keyword and local semantic matches with account-scoped server search, and maintain a Supabase full-text/trigram search index automatically from items, metadata, notes, content and attachments for cross-platform reuse.

- **[iOS / Persistent semantic search index]** Cache local per-item content passages and sentence embeddings for Home search, incrementally refresh changed items, remove deleted items, clear indexed data on sign-out, and show indexed-item coverage in search.

- **[iOS / Home intelligent search]** Add private on-device query understanding, spelling suggestions, and sentence-level semantic ranking to Home search, with a fast lexical fallback when Apple Foundation Models are disabled or unavailable.

- **[iOS / AI model settings]** Remove custom cloud-model selection and API-key configuration from the iOS settings screen, leaving a default-on on-device preference on supported devices with local fallback.

- **[Web / Mobile extension notice]** Hide the browser-extension-disconnected dashboard notification on mobile and keep it available on desktop; preserve guest and sync warnings on both screen sizes.

- **[Web / Mobile dashboard]** Remove the mobile-only under-development blocking overlay so authenticated visitors can use the LaterBox web dashboard on phones and tablets without page-scroll locking.

- **[Web / Whop Ads view-content pixel]** Track the standard Whop `view_content` event once per pricing/plans page view (not checkout or purchases), preserving the existing pixel installation and business scope for ad-group optimization.

- **[CI / App Store version parsing]** Accept App Store Connect marketing versions annotated with a parenthesized build number (for example `1.1 (2)`), treat the parentheses as build metadata rather than a version component, and reject malformed version strings with focused regression tests.

- **[iOS / Plans presentation]** Replace the unreliable nested Settings → Plans navigation link with an explicit full-screen presentation, keeping an accessible dismiss control and the existing restore-purchases workflow.

- **[CI / UI failure diagnostics]** Surface XCTest assertion locations and failed case names in GitHub Actions output, even when the full simulator log exceeds the console tail limit, while retaining full log artifacts for investigation.

- **[iOS / Subscription navigation CI]** Keep an accessible in-content Done control on embedded plan details even when a parent Settings navigation bar is hidden; verify entering, restoration, and returning from Plans via an isolated UI test.

- **[Chrome / Direct downloads]** Add a separate direct Chrome extension ZIP download beside the Chrome Web Store button, link to the latest verified GitHub Release asset, and explain how to install an unpacked extension; avoid regenerating web assets when packaging extensions.

- **[CI / Platform build routing]** Build and release only changed targets: iOS, macOS, web, and browser extensions; rebuild both native Apple apps for shared Xcode sources or version metadata. Keep web and extension pipelines independent and reuse verified release artifacts for unchanged platforms.

- **[CI / iOS signing]** Limit iOS provisioning profile injection to iPhoneOS configurations in the shared Xcode project, leaving macOS signing untouched; cover mixed-platform Debug/Release configurations with regression tests.

- **[iOS / Cloud collection sync]** Reconcile collections by their server-owned, normalized names before uploads, preserve canonical IDs across pull/login, and recover from concurrent-creation conflicts so pending changes no longer fail with HTTP 409.

- **[macOS / App Review subscription compliance]** Align Mac cloud storage with the approved iOS web-managed-account approach: remove in-app checkout and external purchase actions, Whop prices, and paid-plan comparisons; show only existing account storage and usage, and remove upgrade prompts from storage messaging. Intended for review under free cloud-storage companion app guidance (3.1.3(f)); Apple determines final eligibility.

- **[iOS / Subscription navigation]** Replace the repeatedly failing nested Plans modal with direct navigation from Subscription settings, while preserving the Plans content, restore purchases, and back/Done controls; the focused UI walkthrough passes locally.

- **[macOS / App Store upload error 90255]** Build with distributable file permissions and package a normalized, readable staging copy of the signed application; audit every bundled resource and reverify code signatures before submitting the Mac installer.

- **[macOS / CI package signing]** Grant `productbuild` installer-key access in the CI keychain and fail with actionable diagnostics instead of hanging on an invisible signing authorization prompt.
- **[iOS / Subscription UI tests]** Identify the actual Plans sheet by its accessible Done control rather than relying on a scroll-content text label; verify restoration and return to subscription settings.
- **[Supabase / Preview migrations]** Match the committed macOS support-request migration version to the already-applied production migration without changing database schema or remote migration history.

- **[macOS / App Store signing]** Fix installer identity extraction from the imported keychain by replacing an over-escaped `sed` expression with a quoted-field `awk` match; Apple’s installer certificate was already present.

- **[macOS / App Store Connect delivery]** Package the successfully archived Apple Distribution-signed Mac app with its separate Mac Installer Distribution signing identity, verify the `.pkg`, and upload directly to App Store Connect without the problematic Xcode exportArchive signing comparison.

- **[iOS / Subscription plans]** Present plan details directly from the subscription settings view, so the sheet opens reliably inside navigation; update the guest UI walkthrough to verify the current View plan details control.

- **[macOS / App Store bundle identity]** Align the native Mac target with the existing iOS App Store Connect bundle ID `pro.micorp.laterbox` for a shared platform listing, and validate that the distribution profile is specifically for macOS rather than iOS.

- **[macOS / App Store Connect]** Replace Developer ID notarization/DMG GitHub distribution with a separate Mac App Store Connect archive upload workflow; use existing Apple Distribution and Mac profile secrets, and mark the macOS download as App Store coming soon until approved.

- **[macOS / Apple notarization status 7000]** Print Apple’s team-level rejection summary and handle null issue lists; documented the Apple Developer Support action required to enable notarization for the signing team.

- **[macOS / Notarization diagnostics]** Fail closed on Apple notarization rejection, print Apple's issue descriptions, and retain diagnostics as a GitHub Actions artifact instead of attempting to staple a nonexistent ticket.

- **[macOS / GitHub distribution]** Align the notarized macOS packaging workflow with the repository's existing APPLE_DEVELOPER_ID signing secrets; no duplicate certificate secrets required.

- **[iOS / Welcome UI tests]** Wait for the Pro plans action to become interactable before tapping and assert its sheet content; avoid racing welcome-screen layout on CI simulators.

- **[Web / Android distribution pause]** Fix the APK/AAB download route guard so paused Android binaries reliably return HTTP 410 and CI tests pass.

- **[macOS / Shortcuts settings]** Document the system-wide Command–Option–N Quick Capture shortcut in Settings → Shortcuts with full-screen and background usage guidance.

- **[macOS / Full-screen Quick Capture]** Make the global floating capture panel non-activating, visible across Spaces and full-screen applications, and position it on the active display without switching to the LaterBox desktop.

- **[macOS / Global Quick Capture hotkey repair]** Route Command–Option–N directly to the active app capture controller instead of relying on an NSApp delegate cast; remove the overlapping SwiftUI menu shortcut registration, and provide a menu-bar Quick Capture fallback.

- **[Release / macOS distribution]** Add Developer ID-signed, Apple-notarized macOS DMG packaging and checksum verification to automated GitHub Releases; move Android to paused and show macOS on the web downloads page.

- **[macOS / Global Quick Capture]** Register Command–Option–N as a system-wide Quick Capture shortcut, show a floating capture panel over other apps, keep the process alive after closing its window, and request macOS Open at Login for background availability.

- **[macOS / Sidebar cloud storage]** Replace the unavailable storage placeholder with a Web-matched usage ring, native quota popover, plan-aware billing usage, 80/95/100% warnings, refresh, and Plans navigation.

- **[macOS / Plans & billing]** Add a native storage pricing page with Free, Plus, scalable Vault tiers, monthly/yearly live Whop prices, real subscription/storage usage status, secure Web checkout and authenticated subscription management.

- **[macOS / Persistent appearance]** Centralize System, Light and Dark mode in a persisted preferences controller, remove conflicting per-view/window overrides, and restore the chosen mode on launch and relaunch.

- **[macOS / Manual appearance switching]** Apply saved Light/Dark/System preferences explicitly to the dashboard, SwiftUI environment, and AppKit window; add an immediate header theme toggle and reflect the active theme in Appearance settings.

- **[macOS / Settings subpages]** Add iOS-style native Settings navigation with dedicated Account, Appearance, Privacy, Sync, Data Management, Shortcuts, and About pages; apply system/light/dark selection immediately across SwiftUI and AppKit windows.

- **[macOS / Quick Save]** Add an immediate Save now action alongside Continue on the capture step, preserving the full scheduling/details workflow and showing cloud-save errors without hiding the draft.

- **[macOS / Native Settings]** Replace the placeholder Settings page with iOS-style account, appearance, privacy, cloud-sync, data-export, system and support cards; wire genuine per-device preferences, cloud refresh, JSON export, and confirmed sign-out.

- **[macOS / Help & FAQ]** Add native searchable FAQ, support report form, and tracked support requests with live status; extend the Web support API and database platform validation to accept `macos` reports.

- **[Web / Earn legal terms]** Replace the retired paid-plan affiliate rules with current Free-plan eligibility, Whop identity checks, customizable codes, conditional trials, two paid billing periods and three-month qualification, recurring commission rates, holds, disclosures, and controlled payout launch requirements.

- **[macOS / Earn]** Add a native referral dashboard using authenticated LaterBox Earn APIs with live balances, referral progress, commissions, payouts, shareable code, code customization, enrollment, and browser-based Whop verification.

- **[macOS / Collections table and duplicate repair]** Display selected collection items using the standard email table and cloud footer; exclude soft-deleted collections and memberships, deduplicate names in the UI, and protect active collection names in Supabase after merging duplicate memberships.

- **[macOS / Collections]** Add synced native Collections page and folder-icon sidebar popup with per-collection item counts, collection browsing, creation, rename, deletion, and item membership controls.

- **[macOS / Link preview recovery]** Recover missing OG images for cloud-synced links using the Web enrichment endpoint, oEmbed and HTML metadata fallbacks; cache results and update native item tables without blocking sync.

- **[macOS / Sidebar item counts]** Display compact item-count badges on Inbox, Today, Upcoming, Someday, Starred, Kept, Archived and Recently Deleted navigation icons. Counts use matching page filters and update with cloud sync and time changes.

- **[macOS / Kept dashboard]** Add Web-parity Kept view for saved library items with native email table, archive and star controls, item details navigation, and cloud sync footer.

- **[macOS / Recently Deleted]** Add native Recently Deleted listing, restore-to-Inbox, permanent deletion through the existing attachment-storage cleanup service, confirmed Empty Trash, details navigation, and cloud sync status.

- **[macOS / Archived dashboard]** Add a Web-style Archived page for archived cloud items, with restore-to-Inbox, standard row controls, native item detail navigation and the Cloud Sync footer.

- **[macOS / Starred dashboard]** Add a Web-style Starred page including favorites across Inbox, scheduled, kept, and archived items, with native table controls, item details navigation, and cloud sync footer.

- **[macOS / Someday dashboard]** Match the Web Someday schedule view with active deferred items having no return date, newest first, native email-table controls, detail navigation, and Cloud Sync status.

- **[macOS / Upcoming dashboard]** Add a native Upcoming page matching Web scheduling: active deferred items returning from tomorrow onward in the user's local timezone, sorted by return time, with the email table, item details, and cloud-sync footer.

- **[macOS / Today dashboard]** Add the Web-style last-24-hours Today view with recent Inbox arrivals, scheduled returns, arrival counts, native email categories/actions, item details navigation, and cloud sync footer. Respect persisted Inbox-entry timestamps and refresh the rolling window.

- **[macOS / Item Details navigation]** Make the entire Back to Inbox capsule clickable, not only its text and icon.

- **[macOS / Native item details]** Open Inbox rows into a Web-inspired native details page with back navigation, item actions, return scheduling, synced metadata, visual previews, tasks and collection context.

- **[macOS / Cloud Sync icon]** Keep the cloud icon black on its lime-green badge in both light and dark mode.

- **[macOS / Inbox cloud sync footer]** Add a Web-inspired sync bar beneath the email table with truthful push/pull state, last successful synchronization, error visibility and a working Check Updates button.

- **[macOS / Web-parity Inbox rows]** Restyle native Inbox as compact text-first email rows without a leading type icon, load OG previews/descriptions from synced item metadata, fade artwork in on the right, and float clearly bordered hover actions over image backgrounds.

- **[macOS / Inbox row actions]** Use square-edged full-width email row hover/selection states, reveal contextual actions on the right, and connect star/archive/delete actions to Supabase with native confirmation and sync refresh.

- **[macOS / Reliable native URL enrichment]** Resolve YouTube and other media via oEmbed with on-device/web enrichment fallbacks, populate editable title/description/tags and contextual schedule, display image previews, persist metadata with cloud captures, and remove Web redirects from Mac inbox guidance.

- **[macOS / Cloud save and sync]** Connect Quick Save to authenticated Supabase item, metadata and collection writes, upload selected files to the existing R2 attachment service, load real saved items into the Inbox, and refresh automatically and after saves with visible error states.

- **[macOS / Smart Quick Save]** Enrich pasted public URLs with page titles and descriptions, suggest contextual titles/tags and return schedules from capture text, and add signed-in collection selection and new collection draft input to Quick Save Details.

- **[macOS / File picker sandbox permission]** Enable the user-selected file read-only sandbox entitlement for Laterbox's native Open Panel, preventing the runtime AppKit breakpoint when attaching files in Quick Save.

- **[macOS / Quick Save usability]** Rework capture steps into their own aligned progress navigation, add named single-task and titled multi-task checklist capture with removable entries and draft export, and replace the freezing nested file importer with a nonblocking native NSOpenPanel.

- **[macOS / Native Quick Save modal]** Replace the placeholder sheet with a polished, three-step Capture → Schedule → Details flow for links, notes, tasks, and file drafts. Support native input, scheduled presets, tags, file picker and clipboard draft export; clearly disclose that cloud saving awaits macOS sync integration.

- **[macOS / Friendly inbox empty states]** Replace the technical inbox placeholder with a welcoming, theme-aware illustration and concise guidance; distinguish disconnected macOS sync from a genuinely empty category, with an actionable Web fallback and clear Quick Save preview label.

- **[macOS / Inbox category tabs]** Make the active Primary, Articles, Media, and Updates tab highlights strictly rectangular, without rounded corners; keep the outer inbox table corners unchanged.

- **[macOS / Web-style inbox email table]** Replace the Inbox placeholder with the native email-table shell matching Web: toolbar, categories, row structure, theme-aware surfaces, and an honest not-yet-connected inbox state until macOS sync is implemented.

- **[macOS / App naming]** Set the native Mac app's exact visible name and built product to `Laterbox`, while preserving the `LaterBoxMac` Xcode target and bundle identifier.

- **[macOS / Compact header and custom account avatar]** Align the dashboard title closely beside the monochrome brand icon, match the header's vertical position to the icon, and replace the tiny account glyph with a large branded initials avatar that persists the signed-in account email.

- **[macOS / Web-inspired dashboard header]** Replace the basic header with a centered, keyboard-focusable search field, navigation results, AI-organize availability state, Settings shortcut, and account menu with sign-out; match LaterBox light and dark surfaces without pretending unconnected item search is available.

- **[macOS / Sidebar top alignment]** Remove the extra 64-point top inset on the dashboard navigation rail so the LaterBox mark and actions start directly below the native window controls.

- **[macOS / Unified dashboard canvas]** Expand the signed-in workspace, replace the sidebar's boxed app icon with the genuine transparent monochrome LaterBox vector mark (white in dark mode, black in light), and use one continuous page background without a separating sidebar edge.

- **[macOS / Persistent authentication]** Restore securely saved sessions at launch, refresh Supabase access tokens, keep signed-in dashboard across restarts and temporary network failures, and clear Keychain credentials on explicit sign-out.

- **[macOS / Native signed-in sidebar]** Introduce a signed-in Mac dashboard with the web-inspired 84px icon rail, grouped destinations, selection states, tooltips, quick-save sheet and placeholder page shells while keeping unimplemented cloud data explicitly unavailable.

- **[macOS / Dock icon bundle fix]** Package a native LaterBox .icns file and reference it from the macOS bundle Info.plist so the Dock resolves the branded icon instead of the generic application placeholder.

- **[macOS / Dock app icon]** Configure LaterBoxMac with the existing official LaterBox app icon in native macOS icon sizes, ensuring the icon appears in the Dock and application bundle.

- **[macOS / Matched iOS authentication themes]** Match macOS authentication to the iOS graphite-grain dark canvas and soft light palette, including themed input and social sign-in surfaces without changing the native window controls.

- **[macOS / Shared auth fields and brand logo]** Apply reusable rounded custom inputs to password, confirmation and code fields, and display the official LaterBox full logo in light and dark authentication screens.

- **[macOS / Native window controls]** Restore the standard macOS close, minimize, and zoom traffic-light controls while keeping the window title hidden; remove the custom close button.

- **[macOS / Custom authentication window]** Use a clean custom email field with focus styling and inline clear action, hide native titlebar controls, and add an in-app window close button.

- **[macOS / Minimal authentication]** Replace the split login artwork with a centered, compact sign-in/sign-up form; add Google OAuth and native Apple sign-in alongside email authentication and account verification.

- **[macOS / Initial native sign-in]** Introduce a macOS SwiftUI app target in the existing Apple Xcode project with a desktop-designed Supabase email/password sign-in screen and email verification flow. The iOS target remains separate.

- **[iOS / Shake to report & error sharing diagnostics]** Add shake gesture detection across any current app screen to trigger quick bug and error reporting. Includes a dedicated diagnostics and error sharing sheet with live device environment info (iOS version, device model, hardware capability, active tab, auth status, cloud sync metrics, and storage quota), 1-tap copy, native iOS ShareLink integration, and direct support request submission.

- **[iOS / Share extension light and dark theme adaptation]** Update the iOS Share Sheet extension to adapt dynamically to both Light and Dark mode using LaterBox's warm canvas background (#F7F5EE), clean surface cards, and signature pastel lime accent (#E6EDB0), removing forced dark mode overrides across the composer and chrome.

- **[iOS / Maintenance notification floating banner]** Add a real-time maintenance notification banner that floats above the iOS bottom navigation bar when admin maintenance is active or scheduled. Communicates temporary web access unavailability and potential cloud sync delays while reassuring local data integrity, featuring a live countdown action timer and collapsible view modes.

- **[iOS / Earn dashboard refinement & sub-pages]** Refine the iOS Earn UI with dedicated sub-pages for Earnings Activity, Payout History, and Program Rules. Upgrade the referral module with 1-tap copy on links and codes, a quick "Copy all" invite bundle, native iOS ShareLink integration, haptic feedback, and inline previews for recent activity.

- **[iOS / Earn reload & minimal referral tools]** Add a dedicated reload button to the Earn header, ignore background task cancellations so pull-to-refresh never displays false 'cancelled' error messages, and simplify the referral card to display only the link, copy button, and code without verbose descriptive copy.

- **[iOS / Earn dashboard streamlining]** Simplify the iOS Earn dashboard to match the minimal web design. Remove the redundant marketing hero header, title, and green "Your referral status" card. Streamline Whop connect banners, balance metrics, shareable link tools, and 4-step process cards into a clean, direct layout.

- **[Extension / YouTube video and channel save controls]** Add native on-page "Save to LaterBox" controls to YouTube watch pages, Shorts, and video cards, as well as a "Save channel" button on YouTube channel and creator profiles. Automatically captures canonical video URLs, titles, channel author metadata, and high-res thumbnails with dark/light theme integration.

- **[Extension / Google Search video alignment & sitelinks exclusion]** Fix save button alignment on Google Search Video results, ensuring the button appears directly below video titles rather than inline with breadcrumbs. Restrict button injection exclusively to primary search results, filtering out nested sub-pages, sitelinks, and accordion panels.

- **[Extension / Google Search result save buttons]** Add native "Save to LaterBox" action buttons directly beneath Google Search results. Automatically extracts result destination URLs, titles, and snippets, with light/dark theme adaptation and one-click saving to LaterBox.

- **[Extension / Login enforcement & simplified UI]** Require LaterBox authentication for extension captures, context menus, and shortcuts. Streamline the popup to hide save actions and page previews when signed out with a direct one-click sign-in prompt. Strip away verbose configuration text and bloated paragraphs in favor of a clean, minimal "How to use" guide with quick tips and keyboard shortcuts.

- **[Web / Sidebar Earn tab relocation]** Move the Earn navigation tab into the Collections group in the dashboard sidebar rail, clustering workspace assets and rewards together between core triage and system utilities.

- **[Marketing / Referral welcome personalized inviter name]** Resolve and display the referrer's display name dynamically on the public invite page (`/r/[code]`). Features personalized greeting copy ("Alex invited you to LaterBox"), dynamic action buttons, and inviter badges to maximize onboarding trust and conversions.

- **[Marketing / Dynamic referral welcome page]** Create a public, dynamic referral welcome landing page at `/r/[code]` welcoming referred visitors to LaterBox. Displays the personalized invite code, highlights the 500 MB cloud vault and 30-day storage trial perks, features instant universal capture and calm email-style triage previews, and seamlessly preserves 30-day attribution cookies with a direct one-click onboarding flow.

- **[Admin / Minimal feedback email table]** Simplify the admin feedback table into the clean, uncluttered email inbox row design used on the user dashboard. Remove excess select controls and multiple dropdowns, featuring sleek tabs with active indicators, sender column, bold subject with inline message snippet, subtle category/platform badges, date stamp, and hover quick actions with one-click row navigation to full details.

- **[Admin / Feedback inbox table & details view]** Upgrade Admin Feedback & Reports into a comprehensive triage inbox featuring a structured data table with status tabs (Open, In Progress, Resolved, All), live count metrics, search across contacts and messages, category and platform filters, and a dedicated ticket details view (/admin/feedback/[id]) with sender metadata, full message formatting, technical diagnostics, and one-click triage updates.

- **[Admin / Collapsed icon sidebar]** Redesign the Admin Control Center sidebar into the exact collapsed icon rail format of the user app dashboard: 84px width, cream container, brand logo, rounded 52px navigation items with active green indicators, live badge counts, quick return to user app, and floating side tooltips.

- **[Web / Dashboard sidebar admin navigation]** Display an Admin navigation button in the dashboard sidebar rail for authenticated users with administrative privileges (owner, admin, support, analyst), routing to `/admin` in local environments and `https://admin.laterbox.dev` in production.

- **[Web / Earn dashboard full-width layout]** Remove the redundant green referral status banner card and expand all Earn dashboard components to full width to seamlessly match the dashboard layout.

- **[Web / Earn dashboard layout streamlining]** Remove redundant marketing hero header, title, and manual refresh button from the Earn dashboard. Remove persistent "Whop account verified" banner on subsequent visits so it only displays immediately following a successful OAuth connection, presenting referral components directly.

- **[Web / Earn dashboard loading skeleton]** Build a dedicated, full-surface loading skeleton for the Earn tab in the user dashboard. Replace the generic single text box with realistic placeholders for Whop connection status, balance metric cards, referral link/code tools, activity history, and workflow steps.

- **[Web / Guide coming soon state]** Remove Guide from primary header navigation and update the `/guide` page to a calm "Coming soon — working on it" state with shortcuts to documentation and downloads.

- **[Web / Pricing 3-card layout & dynamic storage slider]** Re-architect storage pricing into a clear 3-card structure: Free (500 MB), Plus (10 GB standard), and Vault Scalable Storage featuring an interactive slider for remaining high-capacity tiers (50 GB, 100 GB, 250 GB, 500 GB, 1 TB, 2 TB) with real-time price, quota, and checkout attribution updates.

- **[Web / Pricing page background clean-up]** Remove the header and card background blur color gradients on the storage pricing page (`StoragePricingPage`), preparing the surface for a clean redesign.

- **[Web / Downloads page direct minimalism]** Strip away excess copy, redundant descriptions, and verbose sub-sections on the downloads page. Streamline into a direct, focused layout featuring concise platform cards (iOS App Store, Chrome extension, Android APK, and Web App) with immediate one-click actions and an unobtrusive upcoming desktop row.

- **[Web / Downloads page redesign]** Simplify and modernize the downloads page layout and section architecture. Replace cluttered release note placement and repetitive placeholder cards with a clean, focused hierarchy: primary available clients (iOS App Store, Chrome Web Store extension, Android APK, and Web PWA), a streamlined desktop companion roadmap (macOS, Windows, Linux), clear platform capabilities, and cleanly integrated release notes.

- **[Web / Header navigation dedicated routes]** Restructure header navigation to exclusively use distinct page routes (`/download`, `/pricing`, `/guide`, `/docs`), removing all in-page anchor links leading back to the same page. Update top promo bar to link directly to the interactive guide (`/guide`).

- **[Web / Header navigation & marketing routes streamlining]** Streamline header navigation links to keep only essential and relevant destinations: Features (`/#features`), How it works (`/#how-it-works`), Downloads (`/download`), Pricing (`/pricing`), Docs (`/docs`), and FAQ (`/#faq`). Remove redundant "More" dropdown. Prune obsolete placeholder marketing routes (`/about`, `/features`, `/browser-extension`) and consolidate section anchors so visitors land directly on rich interactive product showcases.

- **[Web / Your LaterBox Your Rules interactive showcase]** Redesign the right-side visual component of the "Your LaterBox. Your rules." homepage section. Replace the static tilted perspective container with a dynamic, tactile interactive canvas that updates in real-time as users select different preference rules (Quick Capture simulator, schedule return presets, real-time light/dark theme switcher, offline sync cache visualizer, smart tags organizer, and local-first encryption card).

- **[Web / Maintenance overlay dev bypass]** Bypass the site-wide maintenance screen and polling in local development environments and on localhost/127.0.0.1 domains so local development and testing are never blocked by production maintenance schedules.

- **[Web / Plans page scroll fix]** Fix storage plans page (`/plans`) not scrolling to view all plan tiers by removing root `overflow-hidden` and `min-h-screen` constraints on `StoragePricingPage`. Add proper overscroll containment and comfortable bottom padding in the app shell layout so all 8 plans, comparison details, and checkout actions can be scrolled smoothly on desktop and mobile.

- **[Web / Admin infinite refresh fix]** Eliminate the recursive fetch dependency cycle in AdminContext where data updates re-instantiated callbacks, causing continuous API polling and UI flashing. Add initial-load guards and separate initial loading from background refresh indicators to ensure smooth, stable rendering across admin views.

- **[Web / Admin routes and sidebar redesign]** Re-architect the platform administration area into dedicated App Router subroutes (`/admin/overview`, `/admin/users`, `/admin/plans`, `/admin/referrals`, `/admin/earnings`, `/admin/feedback`, `/admin/features`, `/admin/maintenance`, `/admin/operations`) with modular page views and shared context. Redesign the admin layout so the sidebar attaches flush to the screen edge matching the LaterBox dashboard aesthetic, with authentic active pill indicators, role badges, app navigation, and responsive mobile drawer support.

- **[Admin / Redesign]** Replace the dark operations dashboard with LaterBox's warm light theme, add feedback and reports moderation, audited feature switches, safe account deletion and scheduled maintenance controls.
- **[Platform / Maintenance]** Add a public maintenance status endpoint and a site-wide countdown/full-screen overlay. Enforce operations switches for Whop checkout, Earn attribution, support submissions, and AI endpoints without enabling automatic payouts.
- **[Cloudflare / Admin domain]** Restrict the Control Center to `admin.laterbox.dev` and redirect the previous dashboard hostname; block the admin API on all non-admin hosts.

- **[Dashboard / Login]** Return dashboard-hostname OAuth and email-link sign-ins to /admin instead of /inbox, preserving the new dashboard session while keeping regular app redirects unchanged.

- **[Admin / Dashboard]** Introduce server-enforced LaterBox Member, Advocate, Owner, Admin, Support and Analyst roles, bootstrap the verified Owner account, and expose secure account-role status in Settings. Whop team roles are optional, display-only metadata.
- **[Admin / Operations]** Add a dark operations dashboard for users and role administration, subscription and storage catalog visibility, referral performance, earnings and payout reporting; require Owner for role mutations and keep financial toggles disabled.
- **[Cloudflare / Admin domain]** Configure `dash.laterbox.dev` as a protected administration entrance on the existing LaterBox Worker; align migration history with Supabase.

- **[Web / Whop callback diagnostics]** Distinguish callback cookie/state errors, token exchange rejections, identity validation failures, and Supabase persistence errors without exposing OAuth secrets; show actionable referral connection errors instead of generic failure.

- **[Web / Production deployment verification]** Tag the health response with its build commit and fail GitHub's Cloudflare release if the public domain still serves a different Worker revision. This detects incorrect Cloudflare accounts or missing domain routes before declaring deployment successful.

- **[Whop OAuth Worker runtime]** Resolve secure OAuth bindings asynchronously using OpenNext's Cloudflare runtime context, validate local credential formats without printing secrets, and log only missing binding names when configuration is incomplete.

- **[Earn / Whop onboarding]** Put verified Whop account connection first, reveal the personal referral code immediately after verification even while commissions are paused, and show callback success or failure clearly. Resolve OAuth runtime credentials through Cloudflare Worker bindings with safe local fallback and actionable connection failures.

- **[Supabase Preview migrations]** Align the four November 9 migration filenames with their already-applied production history versions; SQL remains unchanged and no migration repair/replay is necessary.

- **[Referral onboarding / Whop]** Require a verified Whop account before Earn activation or referral attribution. Show Whop in web and iOS connected accounts, and guide Free and paid users through Whop-first onboarding.
- **[iOS CI reliability]** Bound Xcode build concurrency, increase native build test time budget, retain simulator logs, and prevent stuck simulator cleanup from masking the original build failure.

- **[Web / Whop OAuth setup]** Add a local, clipboard-safe provisioning utility for the confidential Whop OAuth client credentials and signed referral session settings, without logging or committing secret values.
- **[Web / Cloudflare Earn credentials]** Support syncing only new OAuth and settlement secrets to avoid conflicts with existing Whop Worker environment bindings.

- **[Web / Cloudflare version deployment]** Add a production-safe Worker upload and version promotion route that preserves existing custom-domain triggers when the API token lacks zone routes permissions.

- **[Web / Referral code validation]** Align minimum customized code length with the database's eight-character constraint so valid UI submissions persist reliably.

- **[Web / Referral links]** Accept unique customized referral codes from the validated server-side code format and remove outdated paid-only enrollment messaging.

- **[Whop / Trial catalog provisioning]** Shorten only over-limit referral trial plan names to meet Whop's 30-character maximum, retaining previous names for idempotent retries.

- **[Web / Billing production readiness]** Recognize Whop membership deactivation events correctly and keep billing state synchronized on cancellations; clarify how to run trial-plan provisioning.

- **[Web / Whop trial provisioning]** Type the HTTP error response safely so referral-trial catalog provisioning passes production TypeScript checks.

- **[Web / Marketing animation visibility hardening]** Fix hidden/invisible components in "Not another to-do list" and downstream marketing sections by upgrading entrance animations from `gsap.from` to `fromTo` with `clearProps: 'all'` and `once: true`. Eliminates stuck `opacity: 0` states and ensures all demonstration rows and section content remain visible and interactive.

- **[Web / Marketing how it works card stacking]** Convert the 4-step "How It Works" workflow (Drop It, Choose When, Forget About It, It Comes Back) into sticky stacking card deck layout. Each step centers in the viewport, pins in place as the next step stacks on top with layered depth scaling and shadows, and smoothly scrolls together once all 4 steps complete.

- **[Web / Marketing scroll convergence cards]** Enlarge floating cards in the "Later shouldn't mean lost" convergence section into prominent, tactile visual cards with larger icons, typography, and shadows. Upgrade scroll convergence from state-driven scroll events to a GPU-accelerated GSAP ScrollTrigger timeline with smooth inertia scrubbing (`scrub: 1`) for buttery transitions between Stage 1, item convergence, and Stage 2 ("ONE PLACE FOR EVERYTHING LATER").

- **[Web / Marketing problem section animation fix]** Fix invisible problem cards and headings in the "We all have a place called LATER" section by migrating from `gsap.from` to `fromTo` with `clearProps: 'all'` and `once: true`. Prevents elements from sticking at `opacity: 0` during hydration/scroll, and preserves CSS rotation tilt transforms on the behavioral quote cards.

- **[Web / Mobile sidebar drawer reliability]** Fix mobile sidebar opener failing on physical touch devices by transitioning from dynamic portal/style injection to native CSS `translate-x` transitions with pointer-events protection. Disable Lenis touch hijacking on mobile devices to preserve native touch scrolling and eliminate tap delays across both marketing and documentation sidebars.

- **[Web / Marketing App Store top embed]** Embed a dedicated App Store component at the top of the web highlighting LaterBox: Save For Later on iOS (ID 6804139119) with app icon, rating badge, metadata, and direct "GET" / "View on App Store" action, along with Apple iTunes Smart App Banner meta tags in the root document head.

- **[Web / Marketing mobile sidebar opener touch fix]** Resolve mobile touch responsiveness issue where tapping the sidebar hamburger on physical mobile devices failed to open or immediately dismissed. Added fast touch handlers with tap propagation management, ghost-click timestamp protection on the portaled backdrop overlay, and Lenis scroll prevention to ensure reliable tap interactions across all mobile browsers.

- **[Web / Marketing mobile sidebar drawer]** Replace the basic header dropdown on mobile with a full-height, slide-over navigation sidebar drawer. Features a backdrop overlay with body-scroll locking, branded header with close control, categorized navigation links (Product, Apps & Resources) with live active states and badges, and dedicated bottom account/auth actions.

- **[Web / Marketing mobile hero streamlining]** Streamline the mobile hero presentation by hiding redundant CTA buttons (`Launch Web App Free`, `Get for iOS & Downloads`, `Try Guest Sandbox`) on small screens, adapting hero headings and subheadings to punchy, short sentences, and directing immediate focus to the full mobile app preview and download action.

- **[Web / Marketing mobile hero full height preview]** Expand the mobile iOS screenshot container to display the full image height naturally without truncation or gradient overlays, showcasing the complete inbox view and bottom navigation bar within a phone frame.

- **[Web / Marketing mobile hero app preview]** On mobile screens, replace the desktop interactive table preview with a native iOS app screenshot framed in a phone container with an elegant bottom fade-out and download link, preserving the full desktop interactive sandbox on desktop (`md:` and up).

- **[Web / Marketing action buttons visibility fix]** Ensure all action buttons remain visible and interactive across the hero section and preview: convert hero entrance GSAP tweens to `fromTo` with `clearProps: 'all'` so CTA buttons never get stuck in an unrendered zero-opacity state, restore bulk action buttons (Archive, Delete, Star, Snooze) in the table toolbar when items are selected, and add CSS `group-hover:flex` fallback to email row hover action shortcuts.

- **[Web / Marketing preview fixed container height]** Set a fixed, bounded height (`h-[660px] sm:h-[720px] lg:h-[750px]`) on the hero interactive preview container with inner flex management, keeping the entire dashboard sandbox framed like a native desktop app window while enabling clean independent scrolling for the sidebar rail, email table rows, and item details.

- **[Web / Marketing preview table height fix]** Remove artificial `max-h-[500px]` constraints on the interactive preview's email rows and embedded item detail containers, allowing them to fill the full container height (`flex-1 min-h-0`) without an empty white void at the bottom.

- **[Web / Marketing preview sync footer separation]** Separate the Pro Cloud Sync status bar from the email table view container in the hero preview, matching the production `DashboardView` layout: the email table card retains its rounded bottom corners, and the standalone Pro Cloud Sync pill badge sits below with its own card surface and Check Updates action.

- **[Web / Marketing preview item details parity]** Enable full in-situ item details navigation within the hero interactive preview, mirroring the real dashboard's embedded `ItemDetailView`: clicking any email item replaces the table and tabs with the authentic embedded details view, complete with the top item actions toolbar (Back to Inbox, star toggle, Keep in library, Archive, Collections, Snooze, Copy link, and Delete), previous/next item pager, In Inbox status pill, multi-platform media cards (video player hero, article reading view, social card preview, and tasks), and source link with action buttons.

- **[Web / Marketing preview sidebar parity]** Rebuild the hero interactive preview's navigation rail and app layout to match the real production dashboard: LaterBox monogram cube header, 52px rail buttons with authentic counter badges (Inbox, Today, Upcoming, Someday, Starred, Kept, Archived, Trash, Collections, Downloads, Plans, Settings), top omnibar search with AI organize trigger, full-fidelity category tabs with live snippets, colorful category tag pills, and the Pro Cloud Sync status footer.

- **[Web / Marketing smooth scrolling]** Integrate Lenis smooth scrolling across the marketing layout synchronized with GSAP ScrollTrigger ticker, preserving reduced-motion preferences and shielding nested scrollable preview regions with `data-lenis-prevent`.

- **[Web / Marketing hero dashboard preview]** Upgrade the homepage interactive sandbox to faithfully reproduce the real dashboard application UI with the authentic email-style inbox table. Includes the live sidebar rail, omnibar search, category tabs (Primary, Articles, Media, Updates), email-style item rows with sender badges, category pills, star toggles, snooze schedules, hover actions, quick capture modal, and item detail preview using realistic sample data.

- **[Web / Marketing homepage polish & GSAP motion]** Refine the marketing homepage with performant, subtle GSAP scroll-triggered entrance animations across all sections, smooth hero load reveals, and reduced-motion safety. Streamline section flow by removing redundant duplicate interactive previews, updating legacy single-platform references to modern multi-platform capture, and styling exploratory navigation links.

- **[iOS / Streaming media details]** Add inline AVPlayer video/audio playback for direct remote MP4/HLS/MP3/AAC/M4A/WAV sources and secure cloud attachment URLs, with play/pause, scrubbing, native video controls, dark/light styling, and explicit download plus Save to Files sharing for downloadable files (HLS playlists stream only). Match web's provider embeds (YouTube, Vimeo, Spotify, Apple Music, SoundCloud, Lyrica). Keep synced audio/video attachments remote until manually downloaded rather than eagerly copying large files to device; preserve local offline files and non-media attachment behavior.

- **[iOS / Returns scroll navigation]** Remove redundant Today / Upcoming / Someday section headings and subtitles below the chip switcher. Keep the compact, horizontally scrollable chips visible at the top, automatically hide them on downward list scrolling and reveal them when scrolling upward or reaching the top, without resizing the scroll area or creating blank gaps. Retain expandable search, filtered results, native details navigation and the adaptive graphite appearance.

- **[iOS / Compact Returns search]** Make the Today / Upcoming / Someday switcher a short horizontally scrollable row of count badges. Replace the decorative calendar in the Returns header with a search control that expands into a full-width input and Cancel action, hides the header title/description, and filters deferred items by title, source, and saved content within the selected section. Preserve cross-section switching, clear/close behavior, adaptive light/graphite appearance, and contextual no-results feedback.

- **[iOS / Returns appearance and navigation]** Redesign the Today/Returns screen with the same white Light Mode and textured graphite Dark Mode as Inbox, including adaptive overdue/today cards and controls. Replace the horizontally scrollable pill filters with a full-width equal-width Today / Upcoming / Someday segmented switcher, prominent selection states and counts, distinct section descriptions, and helpful context-specific empty states, while preserving return actions and native item-detail navigation.

- **[Web / Item detail chat]** Replace the full item page's raw personal-note textarea (which exposed synced iOS thread JSON) with a conversation-style Notes & Follow-ups thread and composer. Decode the same shared itemThread format as the Inbox side panel and iOS; support sending, quoted replies, editing/deleting messages, reactions, existing poll votes and file references, legacy plain-text notes, and safe save feedback without destroying thread metadata.

- **[iOS / Detail chat composer]** Restore the item-details chat-style input as a persistent bottom composer above the safe area, preserving quoted replies, adaptive white/graphite styling, and keyboard behavior. Keep the web-aligned item card and thread messages scrollable independently; scroll to the latest note after sending without jumping to notes when opening an item.

- **[iOS / Item detail parity]** Consolidate the item-details screen to match the web's single primary item card: preview, source/date/status metadata, editable title, collections/tags, contextual content, attachments, and original-source action, followed by inline personal notes. Plain tasks get a dedicated completion control, while structured tasks retain the checklist. Remove duplicated section containers and generic “Item Details” navigation title. Keep native push/swipe-back, provide direct favorite and status controls, and collect infrequent copy/share/schedule/collection/delete actions in a compact menu with light/graphite appearance.

- **[iOS / Item details appearance]** Give pushed and modal item-details screens true Light and Dark Mode support, with the white/graphite-grain Inbox canvas, adaptive cards and text, readable attachment/checklist/summary/highlight/notes sections, and a theme-aware bottom composer. Update the embedded captured-content reader and collection/tag/scheduling sheets so no hard-coded light surfaces remain in Dark Mode, while retaining native back/swipe navigation.

- **[iOS / Cloud storage popup]** Use the same graphite gradient and subtle static grain as Inbox for the cloud storage sheet in Dark Mode, with transparent scroll and navigation chrome rather than a separate black panel. Preserve the white Light Mode canvas and ensure the quota card and actions remain legible in both appearances.

- **[iOS / Inbox header]** Remove the Inbox header's independent background layer; leave its layout transparent so the underlying page's Light Mode white or Dark Mode graphite grain renders continuously behind it, with no visible seam or duplicated texture.

- **[iOS / Dark mode finish]** Replace the Inbox's pure black Dark Mode with a muted graphite-black gradient and subtle, stationary procedural grain; apply the same treatment to its fixed header while retaining a clean white Light Mode, legible cards, and a matching tab-bar background. Keep the texture noninteractive and deterministic for smooth scrolling.

- **[iOS / Inbox return layout]** Keep the Inbox search bar flush beneath its header after returning from an item detail by housing the header inside the Inbox NavigationStack root instead of resizing the outer tab shell during a push/pop. Restore stable navigation-bar safe-area handling and preserve the existing logo refresh, capture, and cloud quota controls.

- **[iOS / Cloud storage indicator]** Match the web sidebar's circular, status-colored cloud quota ring in the Inbox header, using the authenticated billing entitlement's server-reported storage used/limit and free/Plus/Vault plan. Replace local-device storage details with a cloud usage sheet and plans action; never infer paid cloud usage from local files or show invented percentages when quota is unavailable.

- **[iOS / Inbox navigation and storage]** Replace the top-right More menu with a live on-device storage-usage component linking to Storage Management. Push Inbox and Kept item details through a real NavigationStack path, hide the Inbox-only header while a detail is open, restore the native navigation back button and edge-swipe gesture, and keep item actions accessible from its toolbar.

- **[iOS / Startup and tabs]** Remove the five-second in-app splash overlay and its foreground replay, load the main UI immediately while keeping startup import, sync, and entitlement refresh independent. Keep only a blank, system-required adaptive native launch canvas. Show the custom top header only on Inbox; restore native pull-to-refresh feedback on Today, Kept, Library, and secondary mailboxes.

- **[iOS / Dark previews and launch]** Fix email-preview image fade overlays so they blend into light or dark card surfaces instead of fading into white in Dark Mode. Replace the static beige native launch storyboard with adaptive white/black named colors and a transparent PDF vector cube in black/white variants, matching the animated SwiftUI splash and avoiding a theme flash on startup.

- **[iOS / Inbox appearance]** Give the main Inbox a pure white canvas in Light Mode and pure black canvas in Dark Mode, allow the signed-in root to follow the device appearance, and adapt search, inbox cards, text, borders, and tab/header chrome to maintain legible contrast.

- **[iOS / Refresh logo color fill]** Replace the moving gradient in the centered pull-to-refresh vector logo with a static LaterBox green fill that climbs from bottom to top directly with drag distance, reaches full coverage during sync, then clears when refresh ends. Preserve equal-axis enlargement and transparent cutouts; no rotation or lighting sweep.

- **[iOS / Header and refresh polish]** Remove the main header bottom hairline, keep the centered vector logo’s proportions during pull-to-refresh by scaling both axes equally, and animate a rotating LaterBox-color gradient *inside* the upright logo instead of rotating or distorting the mark. Preserve Reduce Motion behavior and smooth reset after sync.

- **[iOS / Refresh and search fix]** Repair the unresponsive main-tab pull-to-refresh logo by observing real UIScrollView overscroll instead of an unreliable SwiftUI geometry preference, force bounce on short lists, and keep the logo visibly animated during fast sync. Remove the extra drawer button beside Inbox search so the search field occupies the whole row.

- **[iOS / Pull-to-refresh]** Replace the native refresh spinner with animated feedback on the centered vector LaterBox logo: elastically stretch and enlarge on a downward pull, rotate during actual cloud sync, and spring back when complete. Share the experience across Inbox, Kept, Today and Library while preserving their existing refresh behavior and Reduce Motion support.

- **[iOS / Splash theming]** Use a pure white canvas and black vector-logo fill in Light Mode, and a pure black canvas with white fill in Dark Mode. Derive appearance from the system while the splash is visible (including on foreground replay), restore the app's existing appearance afterward, and retain the five-second motion and transparent vector cutouts.

- **[iOS / Splash animation]** Keep the SwiftUI logo fill splash visible for five seconds at cold launch and replay the same animation whenever the app returns from background; prevent overlapping replay completions and continue local/cloud startup independently.

- **[iOS / Launch splash]** Use the transparent SwiftUI cube mark on launch and replace the separate spinner with a brand-green, bottom-to-top fill reflecting local startup stages. Complete the fill before transitioning to the app, without waiting for network or StoreKit; respect Reduce Motion.

- **[iOS / Brand identity]** Recreate the uploaded LaterBox cube monogram as editable, background-free SwiftUI vector paths, supporting adaptive light/dark ink colors, custom tint and subtle reduce-motion-aware assembly animation. Replace the centered image asset in the five-tab header with the vector mark.

- **[iOS / Navigation]** Replace the Inbox-only root with a five-tab navigation system (Inbox, Today, Kept, Library, Settings), move Quick Save to the top-left of a shared header with the LaterBox icon centered, retain secondary mailbox navigation through a More menu, and remove the overlapping Inbox floating action and bottom subscription bar from tabbed layouts.

- **[Web / Deployment CI]** Trigger a fresh main-branch web release and log the Cloudflare 10215 deployment-order safeguard, ensuring the release workflow deploys the latest Worker before updating Apple verification secrets.

- **[Web / Cloudflare CI]** Fix Cloudflare Worker error 10215 during Apple purchase-verification setup by deploying the newly built Worker before updating Apple verification secrets. Preserve the existing validated certificates, encrypted GitHub credentials, and Wrangler diagnostics.

- **[Web / Cloudflare release]** Harden Apple purchase-verification secret provisioning: verify Cloudflare's per-variable size limit, retain dedicated App Store credentials, and surface safely redacted Wrangler diagnostics with actionable Worker permission guidance instead of failing with a generic error. Add isolated tests for failures and sensitive-data redaction.

- **[Web / Dashboard header]** Remove the duplicate Save Item action above the inbox table; keep saving available through the sidebar and its existing capture modal, without changing search, AI Organize, settings, or profile actions.

- **[Web / Marketing navigation]** Increase the public marketing header height and sizing, keep it borderless and shadow-free at the top of the page, and reveal a subtle separator and shadow only after scrolling. Dashboard navigation remains unchanged.

- **[Web / Plans styling]** Match the in-app Plans page background to the standard dashboard canvas and swap green-tinted pricing card accents for neutral surfaces, while preserving the public Pricing page style and Whop checkout behavior.

- **[Web / Sidebar status]** Surface account cloud-sync status for all signed-in users, including Free, and show live storage usage with accessible capacity detail, near-full/full warning levels, and plan upgrade action directly from the sidebar rail.

- **[Web / Plans and pricing]** Keep marketing intro only on public pricing, remove account usage/progress summary from both pricing and in-app plans, and start in-app plans directly with billing cadence and storage tiers.

- **[Web / Billing]** Refresh LaterBox plans and checkout with Whop-sourced live plan prices, a responsive purchase summary, transparent checkout totals, and native Apple Pay/Google Pay availability through Whop's secure payment element. Do not show stale hard-coded prices when Whop pricing is unavailable.

- **[Web / Cloudflare production configuration]** Add secure production deployment helpers that read the ignored production `.env`, sync encrypted Whop billing and Supabase runtime variables to the `laterbox-web` Worker without exposing credentials, and build with production Supabase and `https://app.laterbox.dev` instead of local overrides. Production Worker updated; custom-domain routing requires access to the `laterbox.dev` Cloudflare zone.

- **[Web / Whop billing]** Fix catalog provisioning against the current Whop API: use `account_id` for scoped product/plan listings **and** creation instead of unrecognized `company_id`, which accidentally paginated the public product marketplace. Add read-only `--inspect` diagnostics and regression tests preventing unscoped catalog requests.

- **[Web / Whop catalog provisioning]** Add a safe, repeatable Whop product-and-plan provisioning command for Plus and Vault monthly/yearly pricing. Default to dry-run, require explicit confirmation for live plans, reuse matching existing products and plans instead of duplicating, and write resulting plan IDs into the ignored local environment after a successful run.

- **[Web / Local authentication]** Fix `/login` hydration mismatch from browser-only development toolbar state, point the ignored local Supabase env at loopback rather than a stale LAN address, bound initial session and sign-in requests to prevent indefinite loading, recover visibly from network errors, and make password login sign in rather than attempting account creation first. Preserve existing OAuth, OTP and guest flows, with regression tests.

- **[Web / Authentication pages]** Redesign Login, Sign Up, OTP, password, and display-name steps as a responsive split layout: bright accessible forms on the left and the existing auth-background visual on the right. Retain existing authentication actions, guest mode, third-party providers, and safe redirect handling.

- **[Web / Settings redesign]** Remove the Overview route from navigation, modernize Notification preferences with accessible on/off switches, delivery/permission state, test and reset actions, refine Schedule controls and defaults, and add usable Apps, Backup, Help and policy links with consistent responsive Settings cards.

- **[Web / Settings sidebar]** Remove the redundant Dashboard backlink, Settings title, and descriptive tagline from the settings-only secondary navigation, keeping the navigation links as the first content in the sidebar.

- **[Web / Settings navigation]** Replace the single scrolling Settings page with a dedicated `/settings` sub-navigation sidebar and deep-linkable routes for Account & Security, Schedule, Notifications, Sync & Storage, Backup & Restore, Apps, Billing, Updates, and Legal. `/settings` now opens Account & Security, and old Overview links redirect there. Preserve existing settings actions, forms, account deletion safeguards, billing management and cloud-sync behavior.

- **[Web / Today view]** Replace the scheduled-focus card layout with the existing email-style dashboard table, showing active items that entered Inbox during the last rolling 24 hours. Use recorded Inbox-entry timestamps, due scheduled return times and creation timestamps for legacy direct-Inbox items; keep date sorting and Today sidebar counts aligned, refresh the rolling window, and add boundary tests.

- **[Web / Dashboard Sidebar]** Move Today, Upcoming and Someday immediately after Inbox in the collapsed navigation rail, retaining each tab's existing icon, count, route and tooltip.

- **[Web / Dashboard Notices]** Replace the single-purpose extension warning with a reusable multi-notice banner module. Rotate active notices on an interval, provide previous/next controls and individually scoped dismissal, support multiple actions per notice, retain the extension setup dialog, warn signed-out guests about device-local data and offer login/signup, and surface authenticated sync problems with a retry action.

- **[Web / Grouped tasks]** Create one named task group with a checklist of 2–40 ordered tasks, an optional description, and a shared LaterBox reminder. Persist individual completion in the item’s synced structured metadata, offer per-task checkboxes plus add/rename/remove and complete/reopen-all controls in item details, automatically archive completed groups, and show group progress in the email-style inbox. Single tasks and notes retain their existing workflows.

- **[App / Item Details]** Give tasks a reversible checkbox on the standalone and embedded detail views, using existing archive/Inbox status transitions; show the Article Reader only for classified articles or substantial captured web pages with reader content; and link OG preview images to safe external HTTP(S) source URLs when present. Align the email-view task toolbar with completion semantics and avoid duplicated text rendering.

- **[App / Quick Create]** Give tasks and notes distinct creation workflows: tasks require an actionable title with optional details and reminder scheduling; notes have a writing area, optional title, and no reminder by default. Respect explicit type selection (including URLs and attachments), preserve writing text in storage, add capture payload regression tests, and clarify labels throughout the three-step modal.

- **[App / Reschedule dialog]** Open the email-table Reschedule action in the centered full scheduling modal, replacing the floating picker; add custom 24-hour hour/minute dropdown controls with one-minute precision and preserve existing date selection and save confirmation.

- **[App / Email Toolbar]** Add consistent, styled hover and keyboard-focus tooltips for every in-table reading action, including Back, Star, Keep, Archive, Collections, Reschedule, Copy, Open Source, Delete/Restore, and previous/next. Portal placement prevents the scrollable toolbar from clipping labels.

- **[App / Email reading toolbar]** Consolidate the embedded item actions (star, keep, archive, collections, reschedule, copy, external source, delete/restore) into the email-style table header alongside Back and previous/next. Hide the duplicated detail action bar and inline scheduling panel in embedded mode; retain the standalone item page layout.

- **[App / Email table]** Open saved items in the full item-details view inside the email-style table, replacing the previous split reading panel. Keep list state and table controls, enable Back/Forward with a shareable `?item=` URL, and reuse the same details component on the standalone item route.

- **[App / Sidebar Tooltips]** Display styled, keyboard-accessible icon labels beside the real dashboard sidebar on hover or focus, including navigation, quick save, collections, plan, and sync. Tooltip layer remains visible outside the rail’s clipped scroll container.

- **[App / Collections Flyout]** Remove the desktop icon rail’s right border and anchor a fixed-size Collections popover beside its folder icon, with a visual pointer and an independently scrollable collection list while keeping creation and management accessible.

- **[App / Sidebar]** Switch the authenticated desktop dashboard to a compact, large-icon-only navigation rail; keep tooltips, counts, quick capture, plan status, sync and collection management available through an accessible flyout.

- **[Marketing / Dashboard Preview]** Collapse the interactive sample dashboard sidebar into a compact icon-only navigation rail with larger icons, tooltip labels, and a prominent quick-save action. Keep the real app layout untouched.

- **[Marketing / Interactive Demo]** Replace the real guest-app hero iframe and static dashboard illustration with one responsive, sandboxed marketing dashboard preview in both homepage placements. Sample search, navigation, quick save, schedule, star, complete, and reset are in-memory only.

- **[Marketing / Homepage]** Restore the original centered homepage hero and embedded live demo while preserving the redesigned header, footer, platform showcase, and remaining marketing layout.

- **[Marketing / Platforms]** Replace the outdated Android-heavy home CTA with a polished Web, Chrome extension, and iOS showcase, aligned to current priority platforms.

- **[Marketing / Shell]** Simplify the public footer and shared page layout with platform-first navigation, a consistent final action, meaningful status feedback, and keyboard-accessible main-content navigation.

- **[Marketing / Homepage]** Replace the crowded landing hero with an editorial split layout, a focused free-start CTA, an illustrative library preview, and a clearer real-app demo section.

- **[Marketing / Navigation]** Redesign the responsive public header with a clearer product navigation hierarchy, accessible mobile and resources menus, and focused launch actions.

- **[Billing / Reliability]** Reuse account-owned pending Whop checkout sessions and reject mismatched or orphaned paid membership events; cover webhook account binding, replay protection and plan mismatches with regression tests.

- **[Web / Pricing]** Introduce Free, Plus and Vault storage pricing across public and app plans, update Settings billing access, and remove obsolete refund-page trial claims for new Whop subscriptions.

- **[Cloud / Storage]** Open account-based sync on Web, iOS and browser capture, with server-side storage quotas, reservation checks and safe limits on file uploads.
- **[Billing / Whop]** Begin the provider-safe transition to authenticated embedded Whop checkout, storage tiers and verified webhooks. Retain legacy Paddle and App Store subscription management until customer migration is complete.

- **[Web / Collections]** Merge duplicate same-name collections and their item memberships safely, including cloud recovery, local cache normalization, and prevention of repeated collection creation.

- **[Web / Analytics]** Install the Whop Pixel site-wide in the Next.js document head for the LaterBox business, including the initial page-view event.

- **[iOS / Data Ownership]** Add portable `.laterbox` JSON backups with library items, metadata, return schedules, collections and available attachment bytes. Storage Management now offers export/share and non-destructive import that skips existing IDs; works offline and in guest mode.

- **[iOS / YouTube Share]** Decode the binary NSKeyedArchiver URL payload supplied as text.txt by YouTube's share sheet, including data, file URL, and file-representation inputs, so video links receive normal metadata instead of appearing as file attachments.

- **[iOS / Share Extension]** Detect URL payloads shared as plain text or text files, including YouTube app shares, before treating them as document attachments. Keep video metadata enrichment and social preview behavior available.

- **[iOS / Today]** Add a focused review for overdue and returning-today items, ordered by return date, with Keep, Reschedule and Dismiss actions. Dismiss archives content safely and cancels its reminder; sidebar counts include overdue items.

- **[iOS / Settings]** Prioritize Account, Subscription, Notifications, Appearance and Privacy; move AI models, service status and storage management under Advanced. Keep Sync and Quick Save accessible and relocate update checks to About.

- **[iOS / Capture]** Show social-preview images above chat capture cards when available. Resolve `og:image:secure_url`, `og:image` and Twitter image metadata from linked pages when the enrichment service has no preview; retain text-only fallback when images cannot load.

- **[iOS / Capture]** Standardize full Capture, Quick Save and the iOS Share Extension on the original conversational review interface: shared chat chrome, item previews, actionable review choices, attachments, scheduling, save and undo; retain a common capture draft and import pipeline.

- **[iOS / Settings]** Harmonize the remaining settings screens with the About/Profile canvas, scroll surfaces, and Liquid Glass status hero cards without changing settings behavior.

- **[iOS / Subscription]** Center the Compare plans action within the subscription management card.

- **[iOS / Subscription]** Align subscription settings identity, membership, and management cards with the About and Profile Liquid Glass design while preserving billing actions and purchase restoration.

- **[iOS / Profile]** Refresh the account settings screen with About-style Liquid Glass identity, account details, connected accounts, and session cards while retaining existing authentication actions.

- **[iOS / Settings]** Add a native About page with LaterBox app information, live version metadata, developer attribution, and official website, privacy, and terms links.

- **[iOS / Share Extension]** Connect external iOS share extension ("Save to LaterBox") to use the user's active AI engine from Settings (On-Device Apple Intelligence, Google Gemini, OpenAI GPT, Anthropic Claude, BazaarLink, or Local responses) for intelligent intent deduction, smart collection auto-categorization, checklist formatting, tags, and suggested return dates.

- **[iOS / AI]** Require users to provide their own API key when selecting external AI providers (BazaarLink, Google Gemini, OpenAI GPT, Anthropic Claude) with dedicated model selection, test validation, and persistence, while On-Device Apple Intelligence and Local responses remain fully functional without keys.

- **[iOS / AI]** Generalize capture intelligence across mixed content (tasks with links, videos, images, or documents) to deduce user intent from phrasing, formulate tailored titles and checklist notes, calculate optimal return dates, and provide fallback to Gemini API and BazaarLink free LLM models (Qwen 3.7 Flash, DeepSeek V4).

- **[iOS / Tasks]** Add task/to-do format support with on-device classification for shopping and action lists (bulleted, numbered, or checklists), and interactive checklist completion directly within item details.

- **[iOS / AI]** Automatically enrich captured web links and leverage on-device Apple Intelligence NLP to pre-fill titles, notes, content types, smart collections, and interactive tags across all capture types.

- **[iOS / UI]** Add a full graphical date and time picker with interactive calendar month grid, time selection, and quick time shortcut pills to step 3 return scheduling on the capture screen.

- **[iOS / UI]** Replace category selector on capture screen with dynamic collections picker (including inline new collection creation) and interactive tag chips with enter/: to commit and removal support.

- **[iOS / UI]** Expand the note or summary input in step 1 of the capture screen to fill available vertical space down to just above the Continue button, matching step 1 content layout.

- **[iOS / UI]** Fix status bar styling on capture screen by dynamically switching root active color scheme and cascading dark appearance overrides so time, battery, and Wi-Fi indicators render in pure white.

- **[iOS / UI]** Render the top system status bar in pure white on the dark-themed capture and add-item views, automatically restoring dark status bar icons upon returning to the inbox.

- **[iOS / AI]** Add hardware capability detection for Apple Intelligence on-device models, automatically enabling on-device processing on supported iPhones and displaying real-time hardware support status in Settings.

- **[iOS / Auth]** Style input placeholders in dark/black with clear contrast on the white text inputs in AuthView.

- **[iOS / Auth]** Open Terms of Service and Privacy Policy in an in-app sheet popup instead of navigating out of the app to external Safari.

- **[iOS / UI]** Remove the redundant Save Item button from the mobile sidebar drawer, relying on the permanently anchored quick capture button.

- **[iOS / Dev]** Add Xcode Canvas Previews for InboxView with populated sample items and empty state configurations.

- **[iOS / UI]** Keep the floating quick capture (+) button permanently anchored without animation, remaining visible and accessible during sidebar navigation and active search.

- **[iOS / Core]** Resolve Swift 6 concurrency errors and compiler warnings in StoreKitManager, SharedCapture DTOs, and ShareViewController item provider downcasts.

- **[iOS / Auth]** Prevent automatic auto-finishing after password submission by requiring manual verification code entry and reserving Mailpit code retrieval for explicit user tap in dev mode.

- **[iOS / Core]** Resolve Swift 6 concurrency errors in LaterBoxAPIService by marking LaterBoxDevConfig, runtime configuration, and API service configuration properties as nonisolated Sendable.

- **[iOS / Core]** Resolve Swift 6 concurrency warnings in ServiceStatus models by marking DTOs nonisolated and clean up unused variable warnings.

- **[iOS / Sync]** Resolve Swift 6 concurrency warnings in cloud attachment sync by declaring SharedCaptureStore methods as nonisolated Sendable.

- **[iOS / UI]** Add device capability detection for native liquid glass materials, automatically leveraging hardware-accelerated system blur when supported with high-contrast accessibility fallbacks.

- **[iOS / UI]** Redesign View Pro Plans modal on the Welcome screen with a liquid glass aesthetic, transparent background, frosted cards, and refined typography.

- **[iOS / UI]** Resolve Sign in with Apple Auto Layout constraint conflict by capping maximum button width to adhere to Apple's internal 375pt limit on wider devices.

- **[iOS / UI]** Fix status bar styling on Welcome and Auth screens by binding dynamic color scheme to the root view hierarchy and triggering status bar appearance updates for pure white icons on dark onboarding backgrounds.

- **[iOS / UI]** Set dark preferred color scheme on Welcome and Auth views so the system status bar (time, battery, Wi-Fi) renders in white.

- **[iOS / Dev]** Restrict Auth State Simulator to Xcode Canvas Previews mode, keeping normal iOS simulator and device builds clean.

- **[Welcome / UI]** Update welcome page full-bleed background to the clean, high-resolution desk, coffee, and spiral notebook image across iOS and Web.

- **[Auth / UI]** Update authentication full-page background across iOS and Web to the new desk workspace image featuring plant, book, notebook, and laptop.

- **[iOS / Dev]** Add an in-app interactive Auth State Simulator and separate Xcode previews for every authentication step (email entry, sign-up password, sign-in password, code verification, and data sync).

- **[Web / Dev]** Add an interactive Dev State Simulator toolbar to the web auth page for switching between email, password, and OTP verification flows during development.

- **[iOS / UI]** Remove redundant bottom sign-in link on the welcome screen, keeping sign-in exclusively in the top-right header capsule.

- **[iOS / UI]** Replace onboarding hero illustration with a full-page desk background image, dark contrast gradient overlay, and bottom-aligned typography and action buttons.

- **[iOS / UI]** Relocate "By continuing, you agree to our Terms & Privacy Policy" disclaimer from onboarding WelcomeView to the bottom of the AuthView.

- **[Web / UI]** Add "By continuing, you agree to our Terms & Privacy Policy" disclaimer to the bottom of the login form.

- **[iOS / UI]** Add vertical spacing between the "OR" divider and the "Sign in with Apple" button on the auth screen.

- **[iOS / UI]** Enlarge brand logo in the top right and firmly pin the login form and buttons to the bottom using a geometry-backed vertical spacer.

- **[Web / UI]** Enlarge brand logo in the top right and anchor the login form and buttons directly on the bottom.

- **[iOS / UI]** Remove login container box background, anchor form and buttons directly on the bottom, and left-align title and description.

- **[Web / UI]** Remove login container box background, anchor form and buttons directly on the bottom, and left-align title and description.

- **[iOS / UI]** Refactor the login view with a full-bleed desk checklist background, top-right LaterBox logo, and bottom-anchored frosted card layout.

- **[Web / UI]** Refactor the login page with a full-bleed desk checklist background, top-right LaterBox logo, and bottom-anchored frosted card layout.

- **[iOS / Auth]** Require verification codes on sign in and signup, prompting for a password when an account is not found before delivering the verification code.

- **[Auth / Config]** Require email confirmation code on signup and include verification code in email template subjects.

- **[iOS / Development]** Route dev mode exclusively to local Supabase and Mailpit, rejecting remote endpoints and adding OTP auto-retrieval from Mailpit.

- **[iOS / Auth]** Invalidate sessions created against a different Supabase endpoint on startup and provide an option to use local storage when a session fails.

- **[Releases]** Show the latest changes as readable text in each GitHub Release description.

- **[iOS / Releases]** Check that the App Store signing profile includes Sign in with Apple before archiving.

- **[iOS / Testing]** Match the subscription UI test to the current Plans navigation.

- **[Android / Releases]** Keep Google Play build numbers increasing across release workflows.

- **[Security / Android]** Remove the Better Stack bearer token and direct monitor API fallback from Android builds; load status through the server endpoint.

- **[Security / Web]** Remove the hardcoded Paddle client-side token fallback and require deployment configuration.

- **[Security / Web]** Keep GitHub API credentials out of Next.js client bundles.

- **[Web / Account]** Connect Apple and Google sign-in identities from Settings while keeping the existing LaterBox account.

- **[Web / Authentication]** Add Sign in with Apple to Login and Signup alongside existing Google options.

- **[Downloads]** Offer the public Android APK, current release notes, and direct navigation to all marketing pages.

- **[Releases]** Build a fresh complete release baseline, then carry forward unchanged platform artifacts on every main push.

- **[iOS / Authentication]** Add native Sign in with Apple to login, signup, and account settings linking.

- **[iOS / Sync]** Ignore cancelled refresh requests so inbox reloads do not show a false sync failure.

- **[iOS / Sync]** Preserve URL request cancellation during cloud transport so it cannot be reported as a network outage.

- **[Android / Plans]** Refresh the plans sheet to match the iOS Pro layout with plan cards, feature breakdown, and subscription status.

- **[Android / Inbox]** Add the iOS-style Keep action to the right-side swipe actions for email rows.

- **[Android / Settings]** Align the Plans subpage with the iOS Pro subscription layout and feature presentation.

- **[Android / Inbox]** Restore Snooze beside Keep in swipe actions and keep the date-picker flow available.

- **[Android / Inbox]** Make swipe actions compact circular controls that stay visible while the primary delete action expands.

- **[Android / Inbox]** Remove swipe action button animations for a simpler iOS-style interaction.

- **[Android / Inbox]** Match iOS swipe controls with circular icons and labels below the buttons.

- **[Android / Inbox]** Keep the full right-side Keep, Snooze, and Delete action group visible while swiping.

- **[Android / Inbox]** Align the resting swipe distance with the full action button group.

- **[Android / Inbox]** Add a focused extension animation to the full-swipe action while keeping secondary controls stable.

- **[Android / Inbox]** Correct left-swipe reveal distance and keep Delete compact until its full-swipe extension begins.

- **[Android / Inbox]** Extend the left-swipe resting distance so the Collection action is fully visible.

- **[Android / Inbox]** Match Star’s full-swipe extension to Delete and cap both primary actions consistently.

- **[Android / Inbox]** Keep right-side actions fully visible at rest and dim them only during Delete extension.

- **[Android / Inbox]** Add a custom date picker to Snooze alongside Tomorrow and Next Week options.

- **[Android / Inbox]** Simplify the Pro Member footer by removing the active badge and description.

- **[Android / Inbox]** Add time selection after choosing a custom Snooze date.

- **[Android / Item Details]** Replace the Due Today label with the date the item entered the inbox.

- **[Android / Inbox]** Remove the syncing status description from the Pro footer.

- **[iOS / Onboarding] Optional accounts**: Make account-free entry the primary welcome action and expose Pro plans, purchases, and restore directly before sign-in.

- **[App Store] Subscription review metadata**: Add the Apple standard EULA to localized descriptions and provide review instructions for guest purchases and optional account connection.

- **[iOS / Billing] App Store confirmation window**: Anchor purchases to the active LaterBox window so the confirmation flow remains reliable after a fresh launch.

- **[Billing] Apple notification delivery on Cloudflare**: Fix the Apple SDK transport compatibility so signed subscription updates and account status checks can run with certificate revocation verification enabled.

- **[iOS / Billing] Optional registration and Apple review disclosures**: Allow guest Pro purchases and restores, add explicit secure account connection for web access, separate device delivery from cloud retries, and use the Apple standard EULA with localized subscription disclosures.

- **[Billing] Shared Apple subscription access**: Repair account-linked App Store and TestFlight purchase registration, subscription lifecycle checks, provider-specific management, and duplicate checkout prevention across iOS and web.

- Browser capture is free for all accounts; local captures work without an account or Supabase and import into the local web library.

# Changelog

All notable user-facing changes to LaterBox will be documented in this file.

## [Unreleased]

- **[Development]** Add an isolated local Supabase, MinIO, and Mailpit stack for full-device development without production service access.

- **[Android / Account] Match the iOS Account Details layout with an unboxed profile header and a bottom sign-out action.**

- **[iOS / Inbox] Use the blue syncing loader during pull-to-refresh and keep transient reload failures from showing the generic sync alert.**

- **[Android / Account] Improve Account Details layout and add a clear Google-branded connection button for existing email users.**

- **[Android / iOS / Settings] Use short, friendly one-line names for settings links across mobile platforms.**

- **[Android / Settings] Compact settings navigation links to show only small titles and status badges without descriptions.**

- **[Web / Authentication] Add the Google logo to the login and signup actions.**

- **[Web / Authentication] Add separate login and signup states with Google OAuth login and Google-only signup while preserving email OTP login for existing users.**

- **[Android / Authentication] Split login and signup, add native Google sign-in with Supabase, keep email OTP for existing users, and add Google account connection guidance in Settings.**

- **[Android / Auth] Document the local Android debug signing fingerprints used for Google OAuth setup.**

- **[Web / Welcome] Show the live guest inbox in the home page preview so the welcome experience reflects the current mail design.**

- **[iOS / Inbox] Show the cloud syncing loader while pull-to-refresh is running instead of leaving the default refresh spinner as the only feedback.**

- **[Android / Inbox] Fix pull-to-refresh so downward drags at the top of the inbox reliably trigger a reload.**

- **[Android / Inbox] Extend the Pro member status footer to the bottom edge of the inbox.**

- **[Android / Inbox] Add pull-to-refresh to reload local inbox data and pull the latest cloud changes when available.**

- **[Android / Sync] Preserve the confirmed account plan during sync and temporary entitlement failures so Pro buttons and the inbox bottom sync bar stop flickering between local, free, and Pro modes.**

- **[Android / Cloudflare Attachments & Sync] Upload attachments to Cloudflare storage before syncing items, attaching verified Cloudflare storage references to the item and publishing atomically via publish_item_attachments.**

- **[Android / Security & Privacy] Add Delete Account in Security & Privacy to permanently delete user account, cloud data, and Cloudflare attachments matching iOS.**

- **[Android / Billing] Direct Paddle subscription management: configure Manage Subscription to open the Paddle customer portal page directly rather than redirecting to the generic web login page.**

- **[Android / Sync] Stabilize sync controls to prevent layout glitching and flashing during cloud sync, batch database transactions, and add dedicated loading indicators and skeleton states for syncing items.**

- **[Android / Settings] Disable Later AI model configuration matching iOS, setting local responses as the active offline engine and disabling custom provider/API-key setup until implemented.**

- **[Android / Settings] Add native Service Status page in Settings matching iOS, displaying live BetterStack monitor health, uptime history charts, and SLA metrics using BetterStack API.**

- **[iOS / Android / Sidebar] Add edit and delete collection options on long-press in the sidebar drawer, safely unassigning items without deleting them.**

- **[Android / Sidebar] Collapsible collections in the sidebar drawer under the Collections title, matching iOS and web.**

- **[Android / Email Table & Details] Sanitize null/undefined strings across sync and database, ensure all metadata and collections are fetched, and gracefully hide unavailable components matching iOS.**

- **[Android / Item Details] Fix image preview error by prioritizing local attachments, gracefully handling media failures, and aligning detail page components with iOS layout.**

- **[Android / Cloudflare Attachments] Fetch and restore Cloudflare attachments during cloud sync, detecting missing remote files and attaching them to local items.**

- **[Android / Cloud Sync] Add separate Push and Pull changes in Settings and Inbox bottom bar matching iOS, and automatically fetch and sync changes to cloud when Pro is active.**

- **[iOS / Shortcuts & Control Center] Trigger the system top popup prompt asking what to save directly from Shortcuts and Control Center without opening the app.**

- **[Web / iOS / Security] Account deletion now removes all account data and Cloudflare attachments, with a dedicated iOS Security page for destructive account controls.**

- **[Web / Help & FAQs] Let FAQ and help components sit directly on the site background instead of a separate page surface.**

- **[Web / Help & FAQs] Fix the support tab switcher being vertically clipped under the app header.**

- **[Web / Help & FAQs] Remove the duplicate page intro, keep support tabs visible, and expand FAQ and contact layouts to the available width.**

- **[iOS / Cloud Sync] Fix repeated remote update counts and prevent transient automatic sync failures from interrupting app reload.**

- **[Build / Releases] Publish the changelog with every platform artifact and preserve prior platform assets when only one platform changes.**

- **[iOS / Service Status] Add an interactive uptime history range picker and daily/hourly availability bars for each monitor.**

- **[iOS / Sidebar] Allow the Collections section to collapse into its title.**

- **[iOS / Service Status] Show historical uptime percentages and outage bars with day, week, month, and custom date ranges.**

- **[iOS / Settings] Add a dedicated Status page showing every Better Stack monitor, live service health, last-check times, and pull-to-refresh through a backend-only API token.**

- **[iOS & Web / Sync] Prevent permanently deleted items from being recreated by stale copies on another device.**

- **[iOS & Web / Recently Deleted] Permanently delete item records and Cloudflare attachments together, retaining deletion requests for retry if file cleanup fails.**

- **[Web / Sidebar] Collapse Collections to its heading, rename collections inline, and remove collections with a red minus control while keeping their items in the library.**

- **[Web / Cloud Sync] Clear phantom incoming-update badges by respecting pending local actions, ignoring unknown deleted items, and pulling all remote item pages.**

- **[Web / Inbox] Add an exact scheduling modal with a calendar, local time picker, schedule preview, and explicit confirmation for individual or selected items.**

- **[Web / Inbox] Render snooze time controls outside email cards and table containers to prevent clipped popups.**

- **[iOS / Sync] Reuse cloud attachment records before uploading, match UUIDs regardless of letter case, and reuse existing attachment folders when downloading.**

- **[iOS / Sync] Show sync failures in an in-app popup with a simple explanation and a prefilled issue report for review.**

- **[iOS & Web / Inbox] Display the first attached image as the fading right-side row background, matching OG previews.**

- **[iOS & Web / Inbox] Show the first attached image as a thumbnail in email-style item rows, including web split view.**

- **[iOS / Cloud attachments] Match signed upload UUID headers to server normalization and show storage error details when uploads fail.**

- **[iOS / Attachment sync] Upload and verify every asset before publishing its item and attachment records together; preserve pending attachments during cloud pulls.**

- **[iOS Share / Attachments] Preserve shared image bytes as attachments so they upload and render across devices.**

- **[Web / Inbox] Prefer stored attachment previews over blocked external social-image URLs.**

- **[Web / Attachments] Render iOS shared image attachments as real previews instead of filename-only cards.**

- **[iOS & Web / Attachments] Show successful cloud uploads and make shared attachments downloadable across devices.**

### Public website SEO
- Improve public page metadata, canonical URLs, social previews, structured data, mobile access, and host-specific indexing.
- Add public Features, About LaterBox, and Browser Extension pages with navigation links.


### Added
- **[iOS & Web / Snooze] Enhanced snooze and schedule controls with quick presets and exact date & time picker**: Upgraded the snooze control across iOS and Web to include pre-available quick options (in 1 hour, after 1 day, a week, a month) alongside an exact date and time picker for custom scheduled returns. Added direct snooze action to item details, swipe actions, and context menus.
- **[Web / Cloud Sync] Separate Pull and Push controls with conflict resolution**: Added dedicated Pull and Push actions in Settings and the sidebar Cloud Sync indicator. Tracks incoming changes from Supabase cloud and unpushed local edits in real time. Resolves conflicts by taking the most recent action based on timestamps, allowing separate manual pull or push, or automatic two-step sync (pull first, then push).
- **[iOS / Cloud Sync] Separate Fetch Pull and Push with automatic conflict resolution**: Added dedicated Pull and Push controls in Cloud Sync settings and the Inbox bottom status bar. Displays real-time counts of remote changes ready to pull and local edits waiting to push. When both are available, executes a 2-step sync (pull first, resolve conflicts by prioritizing the most recent action based on timestamps, then push local edits).
- **[Android] Bottom status bar and Get Pro indicator matching iOS**: Added the pinned bottom status bar to the Inbox screen matching iOS. Displays user status indicators with live status badges and subtitles: Guest mode shows "Guest / Local Vault" with "Offline" status and a "Sign In" button; Free tier shows "Free Plan" with a "LIMITED" badge and "Get Pro" upgrade button; Pro tier shows "Pro Member" with an "ACTIVE" badge and status indicators. Anchored the floating action button (+) seamlessly right above the bottom status bar.
- **[iOS] Clipboard banner direct save with tomorrow return schedule and full link enrichment**: Enhanced the in-app copied item detection banner so tapping Save instantly captures the link or note scheduled for tomorrow morning 9:00 AM return. Automatically triggers background link metadata enrichment (authentic title, domain, description, keywords, non-letterboxed OG preview cover, and favicon), schedules local notifications with enriched content, and synchronizes with cloud storage without requiring conversational AI prompts.
- **[Email] Resend template and digest service for unseen inbox items**: Added a branded Resend email template and delivery service showcasing unseen inbox items that have been waiting without being opened. Supports Open Graph preview images and non-letterboxed media covers, styled with LaterBox's warm-canvas palette, dark headers, logo, and action buttons prompting users to review or reschedule items directly on the Web or via deep links in the mobile app. The email sending feature is restricted exclusively to active Pro subscribers.

### Fixed
- **[iOS / Cloud Sync] Unify local and cloud item versions and persist remote items for offline viewing**: Deduplicate item presentation across all views (Inbox, Returns, Library, and Drawer counts) so local and cloud versions of the same item are never shown twice simultaneously. When local items are synced and up to date with the cloud, display only one unified local version. Reconcile matching items by ID and normalized URL during cloud pull and login to prevent duplicate records, and automatically save all cloud-only snapshots into local SwiftData storage for full offline viewing.
- **[iOS / Subscription] Fix subscription check failure and add retry button**: Properly handle 401/403 status codes in `fetchBillingEntitlement` by triggering automatic token refresh and session renewal instead of generic bad server response errors. Added fallback to Supabase RPC `has_pro_entitlement` when the billing endpoint is temporarily unreachable. Added a dedicated Retry button and Sign In action directly in the Subscription & Plans settings view when subscription verification encounters an error.
- **[iOS / Cloud Sync] Automatic token refresh and recovery on expired JWT**: Added automatic Supabase session refresh using stored refresh tokens so cloud sync does not fail with "JWT expired" after an hour. If a refresh token is missing or revoked, displays a clear, actionable "Session expired" message with a direct Sign In button to easily restore authentication without blocking sync.
- **[iOS / Cloud Sync] Fix collection_items RLS policy violation and fetch pull**: Added the missing `user_id` to cloud sync upload payloads for `collection_items` to satisfy Postgres Row-Level Security policies. Updated cloud fetch pull and snapshot decoders to track `deleted_at` tombstones and synchronize local collection memberships.
- **[iOS / Mailbox] Exclude inbox items from Today and isolate upcoming today vs upcoming later**: Fixed inbox items with past or current return dates showing up in the Today tab. The Today mailbox now strictly shows items scheduled to return later today, while Scheduled/Upcoming displays items scheduled beyond today.
- **[iOS / Auth] Single back button on login screen**: Hide the system navigation bar back button on `AuthView` so only one back button is displayed when signing in.

### Changed
- **[iOS / Item Detail] Collapsible flow layout and popup sheet for tags with full-sized collection and reader controls**: Replaced the squashed horizontal stack with an adaptive flow layout, collapsed preview with "+N more" badge, and a dedicated tags popup sheet to view all tags cleanly. Isolated the Collection badge and Reader View button into their own dedicated row with fixed, comfortable sizing so they are never compressed or distorted.
- **[iOS / Auth] Separate login and logout/exit for guest users**: Separated the single combined guest button into distinct Sign In and Exit Guest actions. Signing in retains guest items with the option to merge them into the authenticated account, while exiting guest mode clears all ephemeral guest session data and returns to the welcome screen.
- **[Items Table] Full capsule swipe options with continuous extend on default actions**: Upgraded swipe buttons to full capsule shapes (32dp / CircleShape) and added continuous extension for default actions. Dragging further left seamlessly dissolves Snooze to extend the Delete button across the full width, triggering delete as the default action. Dragging further right dissolves Collection to extend the Star button across the full width, triggering star as the default action.
- **[Items Table] Big rounded corner radius on swipe options**: Upgraded the swipe action button corner radiuses to large 22dp curves with generous floating inset padding and 8dp gaps, giving Star, Collection, Snooze, and Delete buttons a bold capsule aesthetic.
- **[Items Table] Rounded corner swipe options with spacing and dynamic expansion matching iOS**: Polished the swipe action options on items table rows with iOS-styled rounded corners (12dp radius), subtle floating padding, and spacing gaps between action buttons. Added smooth dynamic expansion animations during drag gestures, scaling icon and label elements fluidly with swipe progress, and expanding the outer action button on full swipe gestures.
- **[Items Table] Slide left and right swipe actions for snooze, delete, star, and collection matching iOS**: Added interactive horizontal swipe-to-reveal gesture actions on email table item rows. Swiping right reveals Star and Add to Collection actions, while swiping left reveals Snooze and Delete actions with fluid spring animations, touch gestures, and direct modal dialog triggers for return rescheduling and collection selection.
- **[Item Table] Right-side preview image watermark across table components matching iOS**: Fixed email table item rows not displaying cover images on the right side. Added comprehensive preview resolution supporting Open Graph preview images, automatic YouTube thumbnail derivation (with non-letterboxed 16:9 mqdefault sanitization), direct image files, and attachments. Fixed Android and web table watermark positioning and gradient masking so the right-side image fades seamlessly from the card canvas without blank overlays or cutoffs.
- **[Android] Streamline item details input bar with transparent background and bottom-docked placement**: Removed the opaque container and pill backgrounds from the item details bottom input bar so it rests cleanly and directly at the bottom edge of the screen. Aligned window inset handling with status bar and navigation bar padding, eliminating artificial shadow slabs and allowing notes and follow-ups to be added seamlessly on the natural page canvas.
- **[Android] Smooth slide in and out animations for mobile sidebar drawer**: Enhanced the mobile sidebar drawer with smooth, fluid slide transitions when opening and closing. Configured animated horizontal slide transitions with fast-out-slow-in easing paired with synchronized backdrop scrim fading, providing a seamless in-and-out slide experience when tapping the hamburger menu button, tapping the scrim, choosing a mailbox, or pressing back.
- **[Android] Real-time schedule promotion to inbox and exact device return notifications**: Added automatic real-time transition of scheduled/deferred items into the inbox as soon as their return time arrives without requiring an app reload. Configured exact alarms via AlarmManager and boot completion rescheduling for reliable background delivery, elevated return notification channel to high priority with deep-link navigation, and implemented an in-app reactive ticker to instantly promote due items and update email table mailbox lists in real time.
- **[Android] Unified in-app capture modal matching iOS AI layout with direct text input**: Redesigned `QuickCaptureSheet` to mirror the iOS AI dialogue layout, starting with a clean, focused text input editor when opened without shared content. Features clipboard paste detection, file/photo attachments, real-time link/media enrichment, interactive chat bubbles with AI sparkle avatars, compact typography, and bottom bubble popups for return scheduling choices and post-save management.
- **[Android] Responsive compact text sizing and enriched link/media preview cards in Share UI**: Polished the Android Share to LaterBox UI to respond gracefully to zoomed device screens and accessibility font scales by enforcing a compact, iOS-proportioned density. Integrated the `/api/enrich` and oEmbed pipeline alongside Jsoup scrapers with mobile user agents and generic title sanitization (e.g. Instagram, YouTube, X/Twitter login guards). Added dedicated preview cards for enriched web links, shared image attachments, and text notes with domain labels, cover banners, and external link indicators matching iOS.
- **[Android] Share to LaterBox bottom bubble popups for questions and answer options**: Updated the Android Share to LaterBox interface to match the iOS share experience using bottom bubble popups for guided questions and answers. Features automatic link enrichment and file preview cards, chat-style dialogue bubbles asking when to return the item, and a horizontally scrollable dock of pill-shaped option bubbles (In 10 Minutes, In 1 Hour, Tomorrow, This Weekend, Next Week, No Reminder, Choose Date with interactive date picker). Upon selection, posts a user reply bubble, saves and syncs the item, and smoothly transitions the bottom dock to post-save option bubbles (Done, Change Return, Edit Details sheet, Undo Save) without conversational AI dependencies.
- **[Android] Update Share to LaterBox UI to guided capture only**: Overhauled `ShareActivity` to use the guided capture flow exclusively, matching iOS. Completely removed conversational LaterAI dependencies and prompt screens from the native share target. Shared links, notes, and file attachments are now loaded directly into `GuidedCapture` with automatic URL detection, Open Graph metadata extraction, MIME type inference, format pills, and reminder scheduling, followed by seamless post-save actions.
- **[Android] Refine guided add item modal with automatic link and file metadata classification**: Overhauled the Android guided capture modal to match the iOS GuidedCapture experience. Removed conversational LaterAI dependencies from item capture, replacing them with automatic real-time web scraping via Jsoup and file type inspection. Entering or pasting a link now automatically detects the URL, displays a link detection indicator, fetches the page title, description, and keywords in the background, and populates the title, summary, and tags. Attached files automatically inspect MIME types and file extensions to infer document/media classifications and file names. Added interactive iOS-parity format pills (Automatic, Article, Video, Note, Document, Image, Music, Link), category pills, suggested tag chips, and standard reminder scheduling options (Tomorrow 9 AM, This Weekend, Next Week, No Reminder, Custom Date).
- **[Android] Expandable inbox search with in-place email table results**: Replaced the separate search screen transition on the inbox page with an expandable search experience matching iOS. Tapping "Ask LaterBox" expands the top bar in-place with a back navigation arrow, clear button, and horizontal filter chips for Starred, Attachment, and content format filters. Empty search displays clean recent search suggestions, and active queries render matching items directly in the segmented email table UI with quick result counts, maintaining consistent avatar, domain, timestamp, and action styling.
- **[Android] Restructure settings screen into iOS-style link catalog with dedicated subpages**: Replaced the long inline settings screen with a clean iOS-parity settings hub containing only navigation links to dedicated subpages. The main settings screen presents grouped liquid cards with icons, subtitles, badges, and chevron indicators for Account, Subscription & Plans, Cloud Sync & Diagnostics, Notifications & Alerts, Security & Privacy, Local Storage & Vault, Later AI Models, Check for Updates, and Help & Support. Each link navigates to a dedicated subpage with back navigation, maintaining exact visual and architectural alignment with iOS SettingsView.
- **[Android] Ensure collection creation in mobile sidebar**: Polished the inline collection creation flow inside the mobile sidebar drawer. Enabled auto-focusing the text input when opening the creation field, added single-line enforcement with software keyboard Done action support, prevented duplicate collection creation through repository validation and case-insensitive deduplication, and ensured immediate synchronization and appearance in the active collections list.
- **[Android] Unified email table view for all mailboxes and collections without catalog switching**: Replaced separate catalog overview cards and sub-page navigation for Someday, Today, Scheduled (Upcoming), Starred, Kept, Archived, Recently Deleted (Trash), and Collections with in-place email table list filtering matching iOS. All views now render using the same segmented email table cards with sender avatars, domains, snippets, relative timestamps, star toggles, and contextual empty states, eliminating catalog-switching screens in favor of seamless in-place filtering from the sidebar or active filter badges.
- **[Android] Interactive mobile sidebar drawer matching iOS contents and styling**: Enabled the top-left 3-line hamburger menu button to slide open the LaterBox sidebar drawer. The drawer mirrors the iOS experience with LaterBox brand header, full-width "Save Item" primary action button, live-badged Core Mailboxes (Inbox, Today, Scheduled, Someday, Starred, Kept, Archived, Recently Deleted), Collections section with inline creation and item count badges, Activity links for Plans and Settings, and a Pro/Free plan status footer with cloud synchronization indicators. Selecting any mailbox or collection filters the item list with quick reset shortcuts.
- **[Android] Item details page redesign with top action buttons, follow-ups timeline, reactions, and docked chat input bar**: Redesigned the Android item details screen to match the iOS and web experience. Added the top action header with favorite star, Keep/Archive/Move-to-Inbox status action pill, collection selector modal, native share, open in browser, and delete. Added rich cards for return schedules, document attachments, media previews, captured highlights, AI summary, and full captured content. Implemented an interactive notes and follow-ups timeline with thread parsing/serialization, relative timestamps, quoted snippet replies, and emoji reactions (👍, ❤️, 💡, 🔥, 🚀, 👏). Added a docked bottom chat input bar with quote preview and send action for quickly adding thoughts and follow-ups.
- **[Android] Email table list design for inbox items and remove top category tags**: Adopted the iOS-style segmented email table row design for inbox captures, featuring vibrant colored sender initial avatars, sender domain headers with relative timestamps, bold subject lines, snippet previews, star actions, and subtle background preview watermarks. Removed the horizontal format filter tags bar on top to create an uncluttered, distraction-free inbox list.
- **[Android] Unify top navigation bar with iOS 3-component layout**: Replaced the separate header and search bar with a streamlined top bar featuring only 3 components: a 3-line sidebar opener icon button on the top left, a centered "Ask LaterBox" capsule search bar with sparkles, and a circular user profile avatar on the right with quick menu actions.
- **[Android] Remove mobile bottom navigation bar and retire home screen**: Removed the bottom navigation bar and its buttons to align Android with the iOS UI experience. Retired the home screen overview and focused the primary interface directly on the Inbox screen while keeping other vault screens and settings available for subsequent navigation updates.
- **[Docs] README prerequisites**: Specify Node.js 22 to match the web and extension CI toolchain.
- **[Docs] Native project documentation refresh**: Replace the web starter README, document Kotlin/Compose setup and releases, correct workflow and macOS readiness claims, and update contributor, architecture, and extension navigation after retiring Flutter.
- **[Docs] README navigation**: Added a direct link to the changelog from the README.
- **[Items] Add seen tracking for inbox items upon opening details**: Added a `seen` status attribute to items on both Web and iOS, persisting it locally and across cloud synchronization. When opening an item's details view or side panel, items in the inbox are automatically marked as seen while leaving non-inbox items unchanged.
- **[iOS] Restrict force cloud sync in settings to Pro users**: Restricted the manual "Force Sync Now" trigger in the Settings diagnostics view to active Pro subscribers, showing a direct Pro upgrade action and plan status for Free and guest accounts while disabling cloud sync requests for un-entitled accounts.
- **[iOS] Specific cloud sync error diagnostics and pull-before-push conflict alignment**: Enhanced iOS cloud synchronization error handling to parse and present specific diagnostics (authentication expiration, network unavailability, and server HTTP response errors) rather than generic alerts. Aligned iOS multi-device timestamp conflict resolution with the Web platform by giving deletion actions precedence on identical timestamps during pull-before-push reconciliation, and displayed real-time sync failure messages in Settings diagnostics and manual sync alerts.
- **[Release] Bump version to 1.0.182**: Advanced application marketing version past previously approved App Store release (1.0.181) across iOS, Web, and Extensions, and added automatic version resolution in the App Store Connect release script to prevent uploads with superseded version strings.
- **[iOS] CaptureView post-save undo confirmation and test accessibility**: Added an immediate confirmation screen with 'Undo' and 'Done' options after saving in `CaptureView`, enabling users to review or reverse mistaken saves, and added accessibility identifiers for automated UI test reliability.
- **[Notifications] Ensure inbox return notifications include item title and description**: Updated scheduled return and resurfacing notifications across iOS and Web so notification banners display the item's actual title and contextual description (metadata snippet, summary, or note content) instead of generic placeholder text.
- **[iOS] Add Check for Updates settings sub-page**: Added a dedicated "Check for Updates" sub-page to the iOS Settings directory. Displays current installed version, build number, and build timestamp, queries the live release server to check for pending updates, and provides direct App Store update navigation and recent release highlights.
- **[iOS] Streamline Settings directory layout into unified grouped cards with clean icons**: Refined the Settings directory layout to group navigation links into cohesive rounded card containers with subtle dividers, matching standard mobile settings hierarchy. Removed multi-colored icon backgrounds in favor of clean, monochrome inline icons, tightened row spacing, and added a prominent bottom session action button (Sign Out / Sign In) while maintaining the warm-canvas theme and liquid glass styling.
- **[iOS] Redesign Settings into dedicated sub-pages with directory navigation**: Replaced the single long-scrolling Settings view with a sleek, categorized directory of navigation links. Key settings areas—including Account & Profile, Subscription & Plans, Cloud Sync & Diagnostics, Notifications & Alerts, Security & Privacy, App Icon & Appearance, Local Storage & Vault, Later AI Models, and Help & Support—now each have dedicated sub-pages with live status badges and native navigation transitions.
- **[iOS] Fixed bottom confirm button on return date picker sheet**: Pinned the "Confirm Return Date" action button to the bottom dock of the date picker sheet with solid dark backdrop and safe-area clearance, ensuring the button remains permanently visible and accessible whether the sheet is half expanded (.medium) or fully expanded (.large).
- **[iOS] Fill item card height with OG preview images and eliminate letterbox bars**: Replaced 4:3 letterboxed YouTube thumbnail URLs (`hqdefault.jpg`) with native 16:9 non-letterboxed media covers (`mqdefault.jpg`) and added edge scaling on email row card preview watermarks. OG preview images now seamlessly fill the full vertical height of the item cards across all card sizes, eliminating black bars when cards expand for collection tags or attachment pills.
- **[iOS] Fix dark theme styling in Edit Details and restore return schedule presets on reschedule**: Redesigned `ShareEditSheet` with custom dark card input containers, high-contrast readable white text, muted placeholders, and dark navigation bar styling, eliminating stark white form rows. Fixed a state check in the Share extension options dock that prevented scheduling presets from reappearing when tapping "Change Return" on saved items, and added a "Keep Current" option to easily dismiss rescheduling without altering the date.
- **[iOS] Replace Later AI with inbuilt workers and multiple-choice options in Share extension**: Removed AI models, LLM network calls, and the chat text composer from the Share to LaterBox extension. Captured links, media, and attachments are processed instantly using deterministic local enrichment workers that extract authentic titles, thumbnails, and contextual tags. The share interface presents clean, structured multiple-choice return schedule questions and post-save management actions without artificial intelligence disclaimers or typing prompts.
- **[iOS] White status bar on dark Capture view**: Set `.preferredColorScheme(.dark)` and `.toolbarColorScheme(.dark, for: .navigationBar)` on the full-page Capture view, ensuring the top status bar (time, battery, cellular/Wi-Fi icons, and Dynamic Island indicators) renders in bright white against the black background for optimal legibility.
- **[Extension & Web] Save local captures with tomorrow return schedule and reliably display in web dashboard**: Configured browser extension local captures for Free users to default their return schedule to tomorrow 9:00 AM (`return_at`), matching LaterBox's core postpone-and-resurface workflow. Fixed extension-to-web dashboard bridge origin resolution to support tab URLs, arbitrary local development ports, and 127.0.0.1. Ensured captured items in extension storage are reliably delivered to the connected account's local library and merged across guest/account storage keys, and added an upcoming returns indicator in the empty inbox state directing users directly to their scheduled returns.
- **[Extension] Remove obsolete local library controls and reconnect message**: Cleaned up the extension popup and sidepanel by removing the obsolete bottom mode buttons ("Local library", "Connect account", and "Open local library") and removed the redundant "Reconnect your account to resume pending saves" error banner.
- **[Extension & Web] Local device captures for Free users with web auto-transfer and no cloud sync**: Enabled authenticated Free users (non-guests) to use the browser extension to capture pages, highlights, and links locally on their machine without syncing data to the cloud. When opening `app.laterbox.dev`, the web dashboard automatically imports local captures from the extension into the user's local device storage without sending them to Supabase, keeping them private to that device until the user upgrades to Pro (which automatically migrates all local captures to the cloud).
- **[iOS] Restore item details bottom input bar and streamline captured content viewer**: Restored the convenient docked bottom note/follow-up input prompt on the item details page for easy note entry from anywhere on the screen. In the captured content viewer, removed the format mode selector (HTML/Raw) and fullscreen reader button, streamlining the card into a single, clean formatted reading view.
- **[iOS] Full-page Capture navigation, simplified input, and document/photo attachments**: Routed the inbox '+' action button to navigate directly to a dedicated full-page Capture view within the primary navigation stack rather than presenting an overlay curtain. Removed step indicator bars and badges, simplified Step 1 to show only "Start typing here" with the direct input, and added a '+' attachment button beside Continue offering quick options between documents and photos to attach to items or save directly as attachment-only items.
- **[iOS] Pull-to-refresh scroll down control from top**: Added native pull-to-refresh refresh control to the top of the inbox and returns scroll views, allowing users to scroll down from the top to trigger cloud synchronization, fetch pending updates, and refresh their saved items library with haptic feedback.
- **[iOS] Remove Library tab and modal popup from mobile sidebar**: Removed the redundant Library navigation link under the Activity section of the mobile sidebar drawer and eliminated its associated modal sheet popup from the inbox view.
- **[iOS] Simplified item details page with top-right web action controls**: Reorganized the item details top bar to align with the web interface, grouping core action controls in the top-right (favorite star, Keep/Archive/Move-to-Inbox status pill, collection selector, share/copy link, external Safari source button, and delete). Simplified and decluttered the body content to emphasize what the user saved and returned for (native media player, document previews, hero banners, article reader content, and highlight snippets) while replacing the permanently pinned bottom chat footer and duplicate buttons with an integrated, non-intrusive inline notes and follow-ups editor.
- **[iOS] Extend bottom status bar to physical bottom edge**: Pinned the inbox bottom status and motivational bar to the very bottom of the display, extending its background edge-to-edge behind the home indicator safe area while maintaining proper clearance for buttons, status text, and the floating action button.
- **[iOS] Remove scroll-down Later AI trigger, streamline to Guided Capture only, remove AI models settings, and fix Settings sideways scrolling**: Disabled scroll-down/overscroll Later AI trigger across all scrollable views, replaced the dual-mode Later AI chat overlay with clean Guided Capture (removing the mode switcher and conversational assistant), removed the AI models and provider configuration section from Settings, and eliminated horizontal/sideways scrolling in Settings by restricting the scroll view strictly to vertical axes with bounded layout widths.
- **[iOS] Full-width bottom status and motivational bar on inbox**: Added a pinned bottom status bar spanning the full width of the inbox that dynamically adapts for guest users (prompting cloud account login with direct sign-in button), free users (prompting Pro upgrade for cloud sync and unlimited AI with direct plan sheet button), and Pro users (motivating them with cloud sync confirmation and unlocked power-user status).
- **[iOS] Full-page Settings view and remove Returns Schedule from sidebar**: Transitioned the Settings page from a modal sheet popup into a full-page pushed destination inside the primary navigation stack with clean back navigation and full-width hit-testing, and removed the redundant Returns Schedule link from the sidebar Activity section.
- **[iOS] Full-width clickable hit-test areas across all sidebar links**: Expanded tap target hit-testing to span the entire width of all sidebar links and buttons by applying full-width frame alignment and continuous rounded rectangle content shapes across row spacers and transparent bounds.
- **[iOS] Today, Scheduled, and Someday integrated as in-page inbox view filters**: Eliminated popup sheets for Today, Scheduled, and Someday by routing them directly into the primary Inbox table view as first-class mailbox filters, displaying their contextual titles, reset-to-inbox action pills, empty state messages, and segmented email cards in-place.
- **[iOS] Sidebar header under notch, remove close button, and scope floating plus button to home page**: Inset the sidebar drawer header cleanly below the notch in safe area view, removed the redundant sidebar close button, and confined the bottom floating '+' action button to the home page root view rather than overlaying across the entire application.
- **[iOS] Email table view for Today, Scheduled, and Someday, permanent delete in Trash, and physical slide-in/out sidebar**: Updated ReturnsView (Today, Scheduled/Upcoming, and Someday) to use the signature segmented email table cards, added permanent delete actions in Recently Deleted (Empty Trash / Delete All button in top bar and long-press context menu to Delete Permanently or Restore), and upgraded the sidebar drawer transition to a pure horizontal slide-in and slide-out from the left edge.
- **[Web] Queued cloud sync with pull-before-push reconciliation and timestamp conflict resolution**: Synchronize cloud operations via an asynchronous serialized queue to prevent concurrent sync races across devices and tabs, pull remote cloud modifications prior to pushing local offline actions, and resolve conflicts via timestamp-based last-write-wins (LWW) comparison between local actions (edits, captures, and deletions) and remote state.
- **[iOS] Slide-in left sidebar drawer matching web contents and design**: Replaced the bottom slide-up sheet with a smooth slide-in left drawer matching the web sidebar's exact look and structure (brand header, Save Item capture button, core mailboxes with live counts, Collections manager, Activity links, Plan card, and sync indicator), routing directly to in-app mailbox views, Returns, Library, Plans, and Settings.
- **[iOS] Remove plus icon in details view and show video cover artwork in YouTube cards**: Removed extraneous plus buttons from the item details view and bottom chat prompt bar for a streamlined design, and added automatic video cover artwork thumbnail loading for YouTube cards across the inbox email list and in-app player poster.
- **[iOS] Full-page item details with web actions, media playback, and follow-ups chat UI**: Redesigned item opening into an immersive full-page view matching the web app's layout, featuring top header actions (Star, Done/Return, Reader, Safari, Share, Collection, Delete), native media embed players, OpenGraph previews, and an interactive Follow-ups & Notes timeline stream with a bottom chat prompt bar compatible with the web thread schema.
- **[Auth] Revert to Supabase Auth**: Reverted to Supabase authentication exclusively across the entire application, eliminating Clerk login providers, middleware, and dependencies.
- **[iOS] Expanding active search bar with in-page email table results and filters**: Implemented seamless search input expansion in the inbox top bar with back navigation and clear actions, horizontal filter chips (Format, Starred, Attachments), recent search history, and live query results displayed in our warm-canvas segmented email card format.
- **[iOS] Segmented card styling and #f7f5ee canvas background**: Updated the iOS app background to signature warm canvas #f7f5ee, styled each inbox email item as an individual card with subtle gaps (removing dividing lines), and applied corner radii (4pt for standard corners, 12pt on top corners of the first item and bottom corners of the last item).
- **[Auth] Fix login authentication loading error**: Resolve 'Authentication is still loading. Please try again.' error by asynchronously waiting for Clerk client initialization on submit, reflecting readiness on the login button, and falling back gracefully to clerk.client instances.
- **[iOS] Detached inbox container and right-side OG preview watermark**: Added horizontal margin gap to the inbox list container so it floats cleanly with rounded corners rather than spanning edge-to-edge, and restored the right-aligned fading OG preview image watermark on email rows matching the web app.
- **[iOS] Gmail-style mobile top bar and clean email list layout**: Added a mobile top search bar featuring a sidebar menu button on the left, a large centered search capsule, and a profile avatar on the right. Simplified the inbox by removing category tabs to present a clean email list with sender avatar circles, timestamps, bold subjects, snippet previews, and direct star toggling matching mobile email clients.
- **[Auth] Isolate sessions to app.laterbox.dev and prevent session loading stalls**: Restrict Clerk authentication sessions strictly to app.laterbox.dev, eliminate cross-domain session handling on marketing and docs domains, remove hook reference churn that repeatedly cancelled in-flight session checks, and ensure immediate session initialization completion.
- **[iOS] Email table view for Inbox UI**: Redesigned the iOS Inbox view to use the same email table view layout as the web app, featuring category tabs (Primary, Articles, Media, Updates), email-style table rows with inline sender, title, and snippet, subtle background preview watermarks, quick star toggling, batch multi-selection, sorting, and native swipe actions.
- **[Web] Fix cross-domain CORS preflight and unblock session loading in Clerk provider**: Add comprehensive CORS headers and OPTIONS preflight handling across subdomain redirects (docs.laterbox.dev, app.laterbox.dev, laterbox.dev), include docs.laterbox.dev in authorized origins, avoid blocking Clerk session initialization on useSignIn, and gracefully handle stale legacy Supabase sessions during migration without hanging on checking session.
- **[iOS] Focus on Inbox view and remove Home page and bottom menu**: Streamlined the iOS app to focus directly on the Inbox as the main screen, removing the bottom tab navigation bar and the Home page while keeping the other views preserved and Later AI quick capture accessible.
- **[Auth] Fix production login with Clerk and reliable email verification**: Enable Clerk authentication by default across production deployments, fix backend user email address parsing and verification status resolution in account provisioning and webhooks, and ensure immediate post-verification redirection without email verification errors.
- **[Web] Sticky sidebar footer with Plan and Sync cards**: Pinned the Free/Pro plan and sync/offline cards to the bottom of the sidebar so they remain visible at all times, enabled independent scrolling for the sidebar navigation and collections, and removed the redundant guest mode card.
- **[Web] Automatic account linking and provisioning for Clerk users**: Seamlessly link verified Clerk users to their existing accounts by email and automatically provision accounts for brand new users without requiring manual Supabase sign-in handoff.
- **[Web] Fix Realtime auth token initialization and circular module dependency**: Resolve circular module evaluation between tokens and supabase client, prevent Temporal Dead Zone ReferenceError on clerkTokenGetter during Realtime startup, and protect the Supabase proxy from premature client evaluation during bundler checks.
- **[Web] Fix logo on display name onboarding screen**: Update the brand icon path to `/branding/laterbox-icon.png` in the display name onboarding view and provide a public root fallback to prevent 404 image errors after account creation.
- **[Web] Detailed Clerk authentication error messages for missing requirements**: Clarify the sign-in/sign-up error message when Clerk requires additional information by explicitly listing missing required fields (such as First Name, Last Name, or Username), unverified attributes, and required two-factor verification methods rather than displaying a generic error.
- **[Web] Custom authentication UI with Clerk**: Restore the existing LaterBox email, verification-code, and password screens while using Clerk authentication and retaining legacy-account migration.
- **[Web] Preserve guest access across website and app origins**: Landing-page and footer app links carry an explicit guest destination during the Clerk rollout.
- **[Web] Shared Clerk authentication and staged account migration**: Add shared website/app login, preserve existing account IDs and mobile access, and provide a gradual Supabase-to-Clerk migration behind a rollout flag.
- **[Web] Simplify Help & FAQ page with dedicated form tab and streamlined FAQs**: Streamlined the `/help` page by removing extraneous metric cards and sidebar widgets. Created a focused, distraction-free "Report a Problem" tab containing only the submission form, simplified the FAQ tab with direct, concise answers and fast search, and organized past tickets into a clean "My Requests" tab.
- **[Web] Dynamic and contextual empty states for inbox, mailbox views, and collections**: Updated the table empty state to adapt dynamically based on the active mailbox route (Starred, Kept, Archived, Recently Deleted, Today, Upcoming, Someday, or Collections). Replaced the static "Your primary inbox is clear" message with contextual icons, tailored titles, descriptive guidance, and relevant action buttons for each view.
- **[Web] Multi-collection management popup and controls on table rows & details**: Added collection controls across the email inbox table rows, bulk selection toolbar, item list cards, and side detail reading pane. Enhanced the Add to Collection modal to show existing assigned collections, allowing users to toggle multiple collections on or off, add to new or existing collections, and click to remove items from collections with instant synchronization.
- **[Web] Dedicated Help, Report a Problem, and FAQ page**: Added a dedicated `/help` route and sidebar navigation link for comprehensive support, featuring a live problem & bug reporting form that saves tickets directly into the Supabase database, an interactive "My Support Requests" status tracking table, and a categorized, searchable FAQ knowledge base answering common questions.
- **[Web] Remove Search tab and delete deep search page**: Removed the Search tab from the sidebar and deleted the `/search` page in favor of the persistent top header live search and the Cmd/Ctrl+K fast search modal.
- **[Web] Remove All Items tab and legacy library page**: Removed the redundant "All Items" tab from the sidebar and deleted the `/library` page in favor of the dedicated mailbox views (Inbox, Starred, Kept, Archived, Recently Deleted, and Collections).
- **[Web] Recently Deleted tab with email table view and empty trash option**: Added a Recently Deleted navigation tab in the sidebar under Archived, featuring live count badges, a dedicated `/trash` route, restore and delete forever actions, and a top action banner with an Empty Trash Now button to permanently delete all trash items.
- **[Web] Archived tab in sidebar and email table view**: Added an Archived navigation tab in the sidebar under Kept for archived items, featuring live item count badges, a dedicated `/archived` route, and the unified email inbox table dashboard view.
- **[Web] Kept tab in sidebar and email table view**: Added a Kept navigation tab directly under Starred in the sidebar for saved/kept items, complete with live item count badges, a dedicated `/kept` route, and the unified email inbox table dashboard view.
- **[Web] Starred tab in sidebar and email table view**: Added a Starred navigation tab directly under Inbox in the sidebar for favorited items, featuring live count badges, a dedicated `/starred` route, and the unified email inbox table dashboard view.
- **[Web] Sidebar collections group and email table view for collections**: Added a Gmail labels-style Collections group in the sidebar with a `+` button for inline collection creation, label icons, and item count badges. Clicking any collection opens the unified email table dashboard view populated with the collection's items and dynamic header title.
- **[Web] Someday page email UI table and unified dashboard layout**: Redesigned the Someday page to use the modern email inbox table layout, unified with Inbox, Today, and Upcoming with shared layout header, search, and action tools while displaying postponed Someday items.
- **[Web] Move top header into layout of (app) routegroup**: Extracted the Top Header (Title, Centered Search, AI Organize, Save Item, Settings & Profile, and notification gate) into a shared layout component in AppShell with dynamic page titles, eliminating code duplication across Inbox, Today, and Upcoming pages.
- **[Web] Upcoming page email UI table and unified dashboard layout**: Updated the Upcoming page to use the modern email inbox table and unified dashboard layout, keeping the notification bar, centered search, AI organize, quick capture, and user profile header identical to Inbox while displaying Upcoming postponed items.
- **[Web] Today page email UI table and unified dashboard layout**: Updated the Today page to use the modern email inbox table and unified dashboard layout, keeping the notification bar, centered search, AI organize, quick capture, and user profile header identical to Inbox while displaying Today's scheduled items.
- **[Web] Reduce gap between sidebar and inbox container**: Increased sidebar width to 256px and expanded the Inbox page container to full width without centering margin constraints, reducing the empty gap between the sidebar contents and the active inbox container.
- **[Web] Remove sidebar right divider line**: Removed the vertical border line on the right edge of the sidebar for a borderless, open layout that blends seamlessly into the page.
- **[Web] Unified sidebar background and increased branding gap**: Removed the sidebar's distinct background so the main site canvas seamlessly flows across the sidebar, and added a generous vertical gap between the logo and the Save Item action and navigation links.
- **[Web] Uniform background across details page header and content areas**: Harmonized the background across the details pane header and scrollable content area to use a seamless white background, eliminating the color discrepancy between the header and content body.
- **[Web] Enlarge sidebar branding and remove icon background**: Updated the sidebar header to use a larger transparent black LaterBox icon without a background container and increased the wordmark font size.
- **[Web] Scrollable borderless item detail header**: Removed the bottom border from the side details header and moved the header inside the scrollable content container so it naturally scrolls together with the saved content and message thread.
- **[Web] Video.js 10 player & audio integration**: Integrated official Video.js 10 React video and audio players with custom skins for local attachments and cloud streaming media, providing accessible playback controls, cross-browser streaming, and keyboard shortcuts.
- **[Web] Rich media previews for local and cloud attachments**: Added integrated video player for video attachments, proper responsive image previews, and embedded PDF previews with an external tab button to view the PDF path directly, supporting both locally stored blobs and cloud-backed files in side details and full item views.
- **[Web] Document upload in detail message input**: Added document upload support directly from the detail message input plus menu, supporting file selection, staged preview chips with formatted sizes, and thread entries with local storage references and one-click downloading/viewing without cloud dependency.
- **[Web] White-themed fixed detail input bar and bottom viewport gap**: Restyled the item details input pill to a clean white theme with light borders and fixed it to the bottom of the details pane. Added a dedicated bottom spacing gap to the Inbox page container so the inbox card floats cleanly above the bottom of the viewport.
- **[Web] Viewport-locked Inbox container with internal scrolling**: Locked the Inbox page layout into the viewport so the page itself does not scroll, ensuring the top header controls and the primary inbox container remain constantly in view while email rows and split reading panes scroll smoothly inside.
- **[Web] Redesigned item side detail header**: Removed the "Item Details" label to place sender avatar, sender name, link domain, and date on the same row as the action buttons, positioning the item title directly underneath for a cleaner reading pane layout.
- **[Web] Non-blocking LaterBox extension warning notification bar**: Replaced the automatic full-screen blocking modal with an unobtrusive top notification warning banner that alerts users when the extension is not connected, allowing full use of the web application without requiring the extension while providing an on-click modal to set up and connect the extension anytime.
- **[Web] Unified Inbox item content & interactive thread**: Combined the primary saved item content directly into the conversation stream so that the main item itself can be replied to (attached as context) and reacted to with emoji badges alongside follow-up notes and polls. Relocated the full-page expansion button into the top action toolbar.
- **[Web] Password fallback and signup step for web authentication**: When a login code is not available or sign-up requires a password, seamlessly prompt for password creation before verifying the email confirmation code, allowing new signups and password accounts to complete registration smoothly.
- **[Web] Split-view Inbox item reader with ChatGPT-style interactive bottom bar**: Open clicked inbox items in a side-by-side reading pane while compacting the email list. Features a ChatGPT-style floating bottom pill input to add follow-up notes, edit thoughts, attach earlier notes as context references, react with emoji badges, and create interactive polls with live voting.
- **[Web] Fix Inbox filter dropdown clipping**: Ensure search filter dropdowns and toolbar menus float outside the items container with visible overflow so they are never clipped when the results list is short.
- **[Web] Live search preview dropdown & in-page filter bar**: Added an instant live-search preview popup with quick filter chips, matching results, and Enter execution, plus an in-page search results view with filter pills (attachment, time, starred, format) in LaterBox theme.
- **[Web] Fading OG image watermark on Inbox items**: Display open-graph preview images on the right edge of items with a smooth gradient fade, inspired by anime card art layouts.
- **[Web] Redesigned Inbox header with centered search and profile menu**: Removed the unread count badge next to the Inbox title, centered and enlarged the search input, added a settings shortcut icon, and implemented a user profile dropdown displaying name, email, an add name option when missing, and logout.
- **[Web] Email-style Inbox UI and layout**: Redesigned the Inbox page layout to mirror a modern email client interface with a dense action toolbar (batch select, refresh, bulk actions, pagination), category tabs (Primary, Articles, Media, Updates), and dense email rows featuring sender/domain, inline subject-snippet previews, attachment badges, quick hover actions, and timestamps.
- **[Web] Remove Home page route and sidebar tab**: Remove the `/home` dashboard route and Home navigation tab in preparation for the dashboard redesign, routing web app entry to Inbox.
- **[Web] AI organize collection grouping and de-duplication**: Reuse available collections when organizing items with AI, group multiple items requiring the same collection together, and prevent duplicate collections with identical names.
- **[Web] Recently Deleted section in Library**: Add a Recently Deleted tab to the Library with item restoration, permanent deletion, and empty trash capability.
- **[Web] Simplified Library header**: Replace verbose marketing slogans and storage badge on the Library page with a clean, simple page title.
- **[Web] Simplified Deep Search header**: Replace verbose marketing slogans and offline core badge on the Deep Search page with a clean, simple page title.
- **[Web] Simplified Someday page header**: Replace verbose marketing slogans, badges, and Save to Someday button on the Someday page with a clean, simple page title.
- **[Web] Simplified Upcoming page header**: Replace verbose marketing slogans, badges, and Schedule Item button on the Upcoming page with a clean, simple page title.
- **[Web] Simplified Today page header**: Replace verbose marketing slogans, badges, and Drop Item button on the Today page with a clean, simple page title.
- **[Web] Simple AI organize button**: Replace the large AI organize card widget with a clean action button in the top-right header controls of the Inbox page.
- **[Web] Accurate Inbox metrics**: Show real Items saved, To review, and Starred counts (0 when empty) instead of placeholder numbers.
- **[Web] Inbox header cleanup**: Remove the Tutorial link and theme mode button from the top right of the Inbox page.
- **[Web] Home top bar cleanup**: Remove the menu icon from the Home dashboard top bar; Settings remains available from the sidebar.
- **[Web] Cleaner Save Item button**: Remove the keyboard shortcut badge from the sidebar Save Item button and center its label.
- **[Web] Bigger Save Item button**: Make the sidebar Save Item button much larger and more prominent.
- **[Web] No extension setup flash**: Keep the Inbox extension setup overlay hidden while the connection check runs, so connected users never see it flicker on load.
- **[Web] Cached extension check**: Remember a successful Inbox extension connection for the current sign-in session instead of re-checking on every visit; the cached result is cleared on sign-out, when the browser session closes, or when a new session starts.
- **[Web] Mobile access notice**: Block the web app on phones and tablets with a full-screen overlay explaining the mobile apps are still in development.
- **[Mobile CI] Automatic build numbering**: Assign a unique Android version code for each workflow run and retry, increment iOS builds above App Store Connect history, and preserve the configured marketing version on both platforms.
- **[Android CI] Release runner compatibility**: Use Node.js 24 workflow actions and pin the release runner to Ubuntu 24.04 for reproducible builds.
- **[Android] Release optimization**: Enable R8 code optimization, obfuscation, and resource shrinking for release builds, preserve deobfuscation artifacts, and verify optimization metadata before publishing.
- **[iOS CI] Simulator validation**: Run native validation on an isolated CI simulator with a longer bounded boot period and retained boot diagnostics; update iOS workflow actions for Node.js 24.
- **[iOS, Android & Web] Help and problem reports**: Add a Settings form for problems, help, feedback, and other inquiries with a reply email, confirmation, and retryable errors; store requests securely through a rate-limited API and support database migration.
- **[iOS] Dedicated search**: Open a shared full-screen search page from Home and Inbox, keep regular search available to everyone, automatically refine with free Apple Intelligence on supported phones, and use Gemini for Pro with local fallback.
- **[iOS & Android] Inbox on launch**: Open Inbox by default when entering either mobile app.
- **[Web & Extensions] Inbox extension setup**: Require an installed extension connected to the current account before using Inbox, with an installation and connection overlay, live connection checks, and a trusted dashboard bridge that never exposes extension credentials.
- **[Web] Chrome extension installation**: Open the official Chrome Web Store listing from the public and signed-in download pages instead of downloading a ZIP.
- **[iOS & Web] Gemini availability**: Enable the iOS Gemini endpoint in the deployment configuration with verified Pro authorization, report service-disabled and access errors accurately, and explain when Apple Intelligence fallback is unavailable while preserving content for Guided capture.
- **[iOS] Free Apple Intelligence**: Allow on-device Apple Intelligence without Pro, including local search refinement, and fall back to the Apple model when Gemini fails or is disabled on supported devices, including shared captures.
- **[iOS] Pro settings and icon picker**: Simplified app icon selection and Pro indicators, detect App Store subscriptions at launch before loading prices, refresh Pro access on return, and keep model selection and semantic search refinement responsive to subscription and settings changes.
- **[iOS] Android-style Later AI**: Added Later AI and Guided mode tabs, a full-height guided capture editor with bottom navigation, a compact close/clear header, inline capture actions, and floating prompt suggestions above the chat composer.
- **[iOS] Light appearance only**: Keep the app, share extension, sheets, and shared components in light mode regardless of the device appearance setting, and remove adaptive dark styling from shared cards and backgrounds.
- **[iOS] Later AI shortcut**: Added an Android-style floating + button at the bottom right above the tab bar to open Later AI from Home, Inbox, Returns, and Library.
- **[Build & Release] Build number and version code incrementing**: Modified the unified version bumper so automated build and release routines only increment the internal build number (and Android `versionCode` / iOS `CURRENT_PROJECT_VERSION`), preserving the semantic marketing version until explicit version bumps.
- **[Android] Standard Material 3 navigation bar**: Replaced the floating capsule navigation surface with a standard edge-to-edge Android Material 3 NavigationBar. Features system navigation bar inset handling, a subtle top divider, filled and outlined icon states, inbox badge counts, and refined brand-themed active indicators.
- **[Web & CI] Direct browser extensions downloads (.zip)**: Added direct browser extension download capabilities for Chrome, Firefox, and Safari on LaterBox Web (`/api/download/[filename]` and public static assets), added direct download buttons to the downloads pages, and configured CI/CD to build, package, and attach extension zips to GitHub Releases on push.
- **[Web & CI] Direct Android APK downloads**: Added direct Android APK download capabilities to LaterBox Web at `/api/download/laterbox.apk`, added prominent "Download .apk" buttons to the web download pages and Android tester modal, and configured the Android CI workflow to automatically attach signed production APKs directly to GitHub Releases on push.
- **[CI/CD] Automated extensions packaging & Android Google Play deployment**: Added automated GitHub Actions workflow to build and package production zip archives for Chrome, Firefox, and Safari browser extensions on push to GitHub. Enhanced Android CI workflow to build properly signed release and debug APKs and submit Android App Bundles (AAB) directly to the Google Play Store on push to main.
- **[Android] Official LaterBox branding**: Updated notification icon, app launcher icon, and launch screen. Replaced default Android placeholders with the dedicated monochrome LaterBox emblem for notification status bars, the signature LaterBox green emblem on dark canvas across adaptive and legacy mipmap launcher icons, and a branded dark launch screen for Android 12+ and earlier releases.
- **[Android] Notification access**: Add a prominent permission button, explanation for denied access, Android settings fallback, reminder-channel status, and a test notification.
- **[Android] Free on-device Gemini Nano**: Restore Nano for guests and free members on supported AICore devices, expose model availability and download, and keep a local keyword fallback when unavailable.
- **[Android] Pro AI model selection**: Offer common model presets and custom model names, use the selected model for Later AI and enhanced search, and restrict configuration to Pro members.
- **[Android] Library label**: Rename Recently Deleted to Deleted.
- **[Android] Web subscriptions and Pro sync**: Open web login and plans for subscription purchases and management, refresh access after returning to Android, and restrict cloud sync to signed-in Pro members. iOS purchasing remains unchanged.
- **[Android] Settings design**: Match the iOS-style branded header, centered profile, plan card, and grouped settings sections while preserving native security, notifications, AI, and backup controls.
- **[Android] Pro AI search with Gemini & free upgrade banner**: Pro users receive Gemini-powered AI search term expansion combined with normal search for comprehensive results with visual AI enhancement indicators, while free users receive standard local search accompanied by an upgrade banner to go Pro for AI search.
- **[Android] Inbox search**: Open the shared dedicated search page from the Inbox search bar and header icon, matching Home.
- **[Android] Later AI on-device replacement with Gemini API & keyword-based assistant**: Removed on-device MLKit model downloads. Free accounts use responsive keyword-based prompts for greetings, library questions, search, and direct captures; Pro accounts use the Gemini API for intelligent conversational assistance and automatic metadata extraction. Failures in AI or saving gracefully present polite in-chat fallback guidance directing users to Guided capture with zero red error alerts.
- **[Android] Guided Capture keyboard resizing & action bar elevation**: Dynamically resizes the Guided Capture freeform input view when the software keyboard opens and anchors the Continue and attachment actions directly above the keyboard.
- **[Android] Later AI input keyboard tracking with safeDrawing insets**: Switched to Compose's unified safeDrawing bottom insets so the Later AI input animates upward with the software keyboard and floats comfortably above it without dropping down or double-padding.
- **[Android] Guided Capture full-height editor & keyboard-anchored continue button**: Expanded Guided Capture to provide a full-height freeform input supporting Markdown, HTML, links, and code, anchored the Continue button to the bottom so it raises with the software keyboard, and added a companion circular attachment button with system file picker support.
- **[Android] Later AI keyboard alignment, input sizing & header leveling**: Ensured Later AI input and suggestions sit directly above the active keyboard without double navigation-bar inset padding, normalized empty input field height to match typed text, and aligned the close button to the exact level of the mode switchers.
- **[Android] Minimalist Later AI view & floating suggestions**: Cleared default center empty-state artwork and copy, replacing it with compact, pill-shaped prompt suggestions with rounded corners matching the input bar, floating horizontally above the keyboard.
- **[Android] Later AI header mode switcher & composer alignment**: Added segmented mode switcher in Later AI top header to toggle between conversational Later AI and structured Guided Capture, and aligned the send button in the chat input with symmetric padding and clean spacing.
- **[Android] Vault header refinement & overlay click containment**: Removed header '+' button, restricted greeting text to a single line with ellipsis overflow, and prevented profile clicks when Later AI full-screen overlay is active.
- **[Android] Themed document type icons in Waiting For You**: Styled document and content type icons (PDF, presentations, spreadsheets, documents, audio, video, notes, code, and images) in the Waiting For You inbox preview using dynamic app theme colors.
- **[Android] Themed favicons in Waiting For You**: Restyled link favicons and fallback icons to use the app's signature pastel green accent squircle and dynamic white card surface.
- **[Android] Dynamic centralized AppTheme**: Unified theme system across all screens and components, making green, white, black, and canvas background colors fully dynamic and configurable via `AppTheme` with instant Compose recomposition.
- **[Android] Item icons and favicon enrichment**: Display site favicons for web links and specialized icons for specific document types including PDF, Audio, Video, Docs, Presentations (PPT), Spreadsheets, Code, and Images in inbox previews.
- **[Android] Dynamic search filter tags**: Replaced static content type chips with dynamically populated filter chips based strictly on tags and types from available vault content, hiding filters for content not present in the vault.
- **[Android] Search page text alignment**: Centered text alignment across search placeholder description ("Search titles, links, text content, tags, or topics") and empty state messaging.
- **[Android] Search page header layout**: Positioned the search input at the very top of the screen, replaced the left back button with a dedicated close action on the right.
- **[Android] Home screen items list removal**: Streamlined the Home dashboard by removing the general items list, keeping greeting, search bar, and data overview metrics focused.
- **[Android] Home greeting display name**: Prioritize Supabase auth user metadata display name for the home personalized greeting, with fallback to email prefix.
- **[Android] Home layout reordering**: Repositioned the search bar to the top of the Home screen directly above the data overview metrics.
- **[Android] Home search bar redesign**: Replaced generic outlined text field with a polished, native vault search component with rounded card container, search icon, clear button, and proper typography and sizing.
- **[Android] Home screen layout cleanup**: Removed the "Make room for later" promo card and removed the redundant "Home" page title header on the main Android vault screen.
- **[Android] Sign-in modal simplification**: Removed the circular hero illustration from the sign-in modal sheet for a cleaner, more compact authentication layout.
- **[Android] Welcome screen disclaimer copy**: Updated legal disclaimer link text to "Terms & Policy".
- **[Android] Welcome screen legal disclaimer styling**: Centered the legal disclaimer on the onboarding welcome screen and adjusted to a compact caption2 font size.

### Fixed
- **[CI/CD] Google Play submission configuration**: Fixed Google Play Publisher API rejection by removing the rejected `changesNotSentForReview` parameter and targeting a single App Bundle (`app-release.aab`) for upload.
- **[CI/CD] Build configuration & Android signing resilience**: Fixed Cloudflare web deployment failure by providing safe production Paddle configuration fallbacks in `next.config.ts` and `release.yml`. Fixed Android CI signing failures by validating decoded keystores with `keytool` before Gradle packaging and seamlessly falling back to clean CI signing when repository keystore secrets or passwords fail verification.
- **[Android] Library cards and trash**: Keep all four overview cards equal in size and show deleted items in Recently Deleted, including search results.
- **[Android] YouTube previews**: Provide the app identity required by embedded playback and replace failed players with a Play on YouTube action.
- **[Android] Later AI Gemini API model upgrade & JSON null safety**: Upgraded Gemini default model to gemini-3.5-flash-lite, added multi-model fallback resiliency, fixed local properties typo, and fortified AIAction JSON parsing to safely handle null values and dates without throwing exceptions.
- **[Web] Paddle billing**: Configure checkout builds, distinguish checkout readiness errors, and add authenticated subscription management and cancellation links.
- **[Android] Later AI nested scroll layout crash**: Resolved IllegalStateException by preventing nested vertical scroll modifiers inside GuidedCapture when rendered within Later AI scrollable container.

### Added
- **[Android] iOS-style Library**: Add the branded Library header, four category cards, collection folders, dedicated searchable subpages, and collection creation, renaming, and deletion controls.
- **[Android] Dedicated item details**: Replace the item modal with a full-screen detail page, live metadata, editing and organization actions, and supported media/document previews.
- **[Android] iOS-style Inbox**: Add the branded Inbox header, inline search, counted format filters, FIFO review queue, and rich media cards with collection badges and quick actions.
- **[Android] Full-screen Later AI overlay on plus action**: Replaced modal bottom sheet with a full-screen Later AI overlay matching the iOS interface with glowing brand orb, quick prompt suggestions, conversational assistant, and seamless dismiss gestures when clicking '+'.
- **[Android] Profile avatar menu & quick logout**: Added profile avatar icon in the top right corner of the vault header that opens account details and quick options including logout.
- **[Android] Home 'Waiting For You' section**: Added dedicated 'Waiting For You' section below overview metrics featuring a 3-bar item preview for inbox waiting items and caught-up state.
- **[Android] Dedicated search page**: Added a dedicated search experience with back navigation, automatic keyboard focus, live query expansion, type filters, and clear actions when activating the search input.
- **[Android] Home personalized greeting header**: Added dynamic top-left greeting ("Good Morning/Afternoon/Evening, [Name]") and vault subtitle matching the iOS home header.
- **[Android] Welcome screen simplification & notch safe area**: Aligned the native Android onboarding welcome screen with the minimal iOS design, adding safe-drawing insets for camera notches and status bars, hero illustration layout, and streamlined action hierarchy.
- **[Extensions] Instagram profile saves**: Add Save profile beside Instagram profile controls, capturing visible profile details and their canonical source URL.
- **[Extensions] X profile saves**: Add Save profile controls to X/Twitter profiles with canonical URLs, visible profile snapshots, and account save feedback.
- **[Extensions] X and Twitter post saves**: Add explicit LaterBox save buttons to feed posts and post details, preserving the individual post permalink, visible text, author, timestamp, and media previews.
- **[Extensions] LinkedIn profile saves**: Add a Save profile action beside profile controls, preserving the visible profile snapshot and canonical source URL.
- **[Extensions] LinkedIn post saves**: Add explicit Save to LaterBox actions to LinkedIn feed posts and post details, capturing the individual post and following dynamic navigation.
- **[Extensions] Instagram save tooltip**: Explain the LaterBox box icon with a tooltip on hover and keyboard focus.
- **[Extensions] Instagram icon styling**: Use borderless, icon-only LaterBox actions that follow Instagram’s icon color and size across feed, Reels, and post dialogs.
- **[Extensions] Reel action spacing**: Place LaterBox in its own centered action-rail slot with clear spacing from Instagram’s bookmark.
- **[Extensions] Scrolling Reel grouping**: Associate Reel save actions with their video container rather than audio-cover thumbnails in the action rail.
- **[Extensions] Instagram layout fixes**: Improve feed and scrolling-Reels detection, adapt save labels to available action-row space, and use a distinct LaterBox box icon.
- **[Extensions] Instagram post saves**: Place Save to LaterBox beside Share on supported Instagram posts and Reels; pause injected post buttons on other social sites during the trial.
- **[Extensions] Sidebar availability**: Hide sidebar controls and disable sidebar actions when the browser does not expose a supported sidebar API.
- **[Extensions] Save controls**: Refined the popup page-button setting, floating quote toolbar, social-post buttons, and accessible save feedback.
- **[Extensions & Web] Rich paid-account capture**: Unified page, highlight, and social capture with readable Markdown snapshots, source references, account-scoped offline retries, connection recovery, and selection controls. Renamed the shared browser extension project to `laterbox-extension/`.

### Removed
- **[All apps] Legacy cross-platform app**: Removed the root Flutter/Dart application, platform runners, tests, generated artifacts, and release tooling. Swift and Kotlin are the native app implementations; the Next.js web app, browser extensions, backend, and shared branding remain. Windows and Linux native replacements are not included in this cleanup.

### Release readiness
- **[macOS] Paid MVP release baseline**: Mac App Store is the first paid distribution channel. LaterBox Pro is offered through StoreKit at $3.99/month or $39.99/year, each with a 14-day trial. The release scope includes every advertised macOS integration and requires verified capture recovery, permissions, notifications, sync, purchases, and restores before shipment.
- **[macOS] System Status**: Settings now provides a single readiness view for Mac integrations, permissions, sync, notifications, and StoreKit billing, with retry guidance and copyable diagnostics.

### Fixed
- **[Extensions] Instagram profile theme contrast**: Switch the profile save button between white on dark surfaces and black on light surfaces as the theme changes.
- **[Extensions] Instagram profile button placement**: Place Save profile beside the username with compact rounded corners.
- **[Extensions] X profile button alignment**: Align Save profile with the native profile actions and match their control height.
- **[Extensions] LinkedIn people and companies**: Show save actions on personal and company profile pages and individual profile cards, including layouts without a More button.
- **[Extensions] LinkedIn redesigned feed**: Support the live list-item/component-key feed and link-based Send actions. Preserve individual snapshots with a source text reference when LinkedIn exposes no post permalink.
- **[Extensions] LinkedIn feed and photo dialogs**: Recognize additional post containers, icon-only Send actions, and post identifiers without changing Instagram controls.
- **[Extensions] Stale page messaging**: Handle unavailable extension messaging after reloads without uncaught errors when a page reconnects.
- **[Web & CI] OpenNext Cloudflare Edge Middleware Compatibility & Decoupled Local Builds**: Restored Edge Middleware convention (`src/middleware.ts`) required by `@opennextjs/cloudflare` to eliminate `ERROR Node.js middleware is not currently supported` during Cloudflare worker bundling. Decoupled version bumper from local `prebuild` scripts so local builds run fast and clean without triggering repository-wide version bumps.
- **[Web] Cloud Snapshot Schema Cache Query Recovery**: Removed unused query to unmigrated table `item_content` in `ItemContext`, resolving `PGRST205: Could not find the table 'public.item_content' in the schema cache` errors that prevented cloud synchronization from completing.
- **[Extensions] Instagram Post Modal Icon Brightness**: Brightened the LaterBox save icon in Instagram post modals and dark surfaces to match the primary crisp white color of native Like, Comment, and Share action buttons instead of falling back to dim secondary text color.
- **[Web] Web Capture Enrichment Persistence & Multi-Format Reader**: Fixed web URL capture enrichment disappearing after capture or sync by saving enriched titles, preview images, and metadata directly to localStorage and pending sync queues, preventing cloud sync hydrations from clobbering local metadata, expanding the backend enrichment route with clean article body, Markdown, and sanitized HTML extraction, and adding Formatted, Markdown, and HTML Reader views to item details.
- **[Web] Accurate offline sync status**: Cloud sync indicators now show Offline with retry guidance when cached data is retained after an authentication or connection failure.
- **[Web] Bounded JWT recovery**: Refresh future-issued sessions once, cap query retries, and preserve cached data when any cloud snapshot query fails instead of restarting synchronization indefinitely.
- **[Web] Next.js 16 Proxy Convention & Extended Clock Skew Resilience**: Migrated deprecated Next.js `middleware.ts` to `proxy.ts` using the new `export function proxy` convention. Extended query retry thresholds in `ItemContext` to tolerate wider local clock drift margins (up to 30s) against PostgREST `PGRST303` rejections, avoiding premature fallback to offline state while authentication tokens normalize.
- **[Web] Guest Demo Data Removal & PostgREST Clock Skew (PGRST303) Recovery**: Completely removed hardcoded demo items (`DEFAULT_GUEST_ITEMS`) and demo card restoration buttons so guest mode starts with a pristine empty canvas. Fixed data loading mismatches on localhost where authenticated accounts displayed empty inbox views due to PostgREST `PGRST303` ("JWT issued at future") errors caused by transient clock drift between client JWT issuance and database servers; added intelligent retry with exponential backoff on clock skew rejections across all remote database queries to ensure user items load reliably.
- **[Android] Native feature parity**: Bringing the Swift app’s capture, Later AI, local search, collections, returns, sharing, item editing, and account settings to native Jetpack Compose with the shared warm canvas and green brand theme.
- **[iOS] Simulator AI availability**: Simulator captures use guided input without trying to load the physical-device Apple Intelligence model, keeping native validation deterministic.
- **[iOS] Cloud sync entitlement guard**: Restored the verified Pro check at the native cloud synchronization boundary.
- **[CI] Native iOS and web releases**: Path-scoped Swift iOS TestFlight uploads and Next.js Cloudflare deployment replace legacy multiplatform release jobs, preserving the existing iOS app identity.
- **[Web & iOS] Cross-Platform Guest Item Migration & Cloud Sync Resilience**: Automatically migrates local guest captures created on web to authenticated user accounts upon login, immediately persisting them to Supabase so items saved on web are visible on iOS. Removed conflicting manual token refresh calls on web that prematurely triggered `SIGNED_OUT` events and forced users back into guest mode during initial sync. Streamlined iOS cloud sync to run for all authenticated users and made remote snapshot decoding resilient against optional and null fields.
- **[Web] Localhost Session Retention & Universal Remote Items Sync**: Fixed authenticated session vanishing on localhost after signing in. Removed destructive local sign-out cascades from data fetch handlers that previously purged saved tokens upon transient query errors. Ensured the Supabase client explicitly binds session storage to localStorage and only transitions to guest mode on explicit sign-out events. Removed Pro-plan gating from cloud item fetching, ensuring all remote captures, metadata, notes, collections, and attachments are fully hydrated and cached locally whenever an account signs in.
- **[Web] Login Page Dashboard Redirection & Display Name Prompt Streamlining**: Added automatic redirection from the web login page to the dashboard when a valid user session is already present. Updated OTP verification to reuse saved display names from authentication metadata and local profile storage, skipping the name prompt on subsequent logins and only asking for a display name during brand-new account onboarding or when no name is currently saved.
- **[Web] Infinite 401 Loop Prevention & Resilient Auth Recovery**: Fixed infinite HTTP 401 (Unauthorized) query loops in the web client caused by expired or invalid Supabase session tokens. Added concurrency guard refs, stabilized hook dependency tracking on user ID instead of object references, ensured unrecoverable authentication failures invoke local scope sign-out and graceful transition to guest mode without throwing unhandled exceptions, and safeguarded billing entitlement refreshes from triggering recursive renders.
- **[iOS] YouTube Title Extraction & Metadata Description Presentation**: Fixed saved YouTube links receiving generic `"- YouTube"` titles and generic boilerplate descriptions. Added robust title cleaning (`cleanTitle`, `isGenericTitle`) to strip trailing site suffixes and reject empty or shell titles (`"- YouTube"`, `"YouTube Video Playlist"`), prioritizing authoritative oEmbed video metadata. Filtered out legacy metadata tags (`camera phone`, `video phone`, `free`, `upload`), added description presentation in `ItemDetailView`, and added auto-healing on item load for captures with generic titles.
- **[iOS] Share Extension Save Resilience & File Provider Recovery**: Fixed "Save failed: The file doesn’t exist" error when sharing content to LaterBox. Resolved App Group container resolution with resilient simulator and device fallback in `SharedCaptureStore.root()`, added security-scoped file URL handling for shared file representations, and added defensive file copy safeguards in `ShareCaptureModel`.
- **[Web] Cloud Sync Session Recovery & 401 Error Resilience**: Fixed web client syncing errors caused by expired Supabase auth tokens (401 Unauthorized / PGRST301). Added proactive session expiration checks and token refresh in `ItemContext`, auto-refresh and retry in `syncPendingCaptures`, and resilient session recovery in `BillingContext` before entitlement verification.
- **[iOS] Share sheet Later AI parity**: Shared captures now use the same black chat shell, header, message styling, and green composer as in-app Later AI.
- **[Cloud Sync & Health Monitoring] Modern Supabase Key Authentication**: Fixed Cloud Sync database health check failing with 401 (`PGRST301: Expected 3 parts in JWT; got 1`) by attaching `Bearer` authorization only to JWT tokens while providing `apikey` for modern Supabase key formats, ensuring uninterrupted cloud sync monitoring across Better Stack status checks.
- **[macOS] Quick Capture removal**: macOS no longer registers the floating Quick Capture hotkey or exposes it in the menu-bar menu or Settings; use the standard Save Item workflow and Companion instead.
- **[macOS] Light connected window chrome**: Restored the light desktop palette and removed the native title-bar separator so the traffic-light area and sidebar read as one continuous surface.
- **[macOS] Connected title bar and sidebar**: The native traffic-light bar and desktop sidebar now use the same charcoal surface in light mode, eliminating the visible color break between them.
- **[macOS] Database connection safety**: Native SQLite access now routes through one shared Drift database server across app isolates, preventing competing database lifecycles during capture, sync, and shutdown.
- **[Web] Card action menus**: The three-dot menu now renders above card boundaries and stays visible on small cards or near viewport edges.
- **[Web] Music source labels**: Music cards and item actions now identify the originating service (including Apple Music and Spotify) and avoid presenting a Spotify label or icon for unrelated music links.

### Changed
- **[Web] Search Branding Alignment to Later AI**: Updated search UI terminology from Gemini to Later AI across search loading states ("Searching with Later AI..."), search toggles, and status badges, and removed technical model name tags from the search results banner for a seamless brand-aligned experience.
- **[Web] Dynamic Search Suggestions with Guaranteed Results**: Updated search suggestions on the Deep Search page (`/search`) to dynamically derive from the user's actual vault items (matching active content types, save dates, top domains, and prominent keywords). Guarantees every suggested pill returns verified matching results upon clicking.
- **[Web] Extension Upgrade Notice Icon Standardization**: Replaced raw lightning emoji in browser extension upgrade banners across the plans and pricing pages with the Lucide `Zap` SVG icon.
- **[Web] Schedule & Timeline Header Badge Icon Standardization**: Replaced raw emojis across the scheduled timeline views (Upcoming, Today, and Someday) with proper Lucide SVG icons (`Calendar`, `Clock`, `Zap`, and `Sparkles`) and standardized divider badges.
- **[Web] Library Header Badge Icon Standardization**: Replaced raw book emoji in the library header pill with proper Lucide SVG icons (`BookOpen` and `Database`) for visual consistency with the search and system headers.
- **[Web] Search Page Header Icon Standardization**: Replaced raw unicode search emoji in the offline search header pill with proper Lucide SVG icons (`Search` and `Database`) for a polished, cohesive UI.
- **[Web] Inbox Page Header Streamlining**: Removed the redundant back button from the main Inbox header to keep the primary dashboard landing view clean and focused.
- **[Web] Download Hub Badge Styling Refinements**: Updated "Live on App Store" and "iOS & iPadOS" badges across both marketing and in-app download pages with compact small corner radiuses (`rounded-lg`) and warm neutral theme styling (`bg-[#ebe7dc]` border-framed badge with charcoal indicator), removing green styling.
- **[Web] Marketing Header Plans Link Alignment**: Updated the Plans navigation item in the marketing header to route to the marketing `/pricing` page instead of the in-app dashboard plans page (`/plans`).
- **[Web] Light Theme Standardization for Downloads Hub**: Standardized all downloads center components to the signature warm cream light theme (`bg-white` cards with `border-[#e4e0d5]`, crisp `#171711` typography, and harmonious status badges), eliminating conflicting dark mode overrides so typography and roadmap cards render clearly.
- **[Web] Dashboard Downloads Center Route Alignment**: Ensured the download page is fully available and seamless within the authenticated dashboard (`/downloads`), updating navigation links in the application sidebar and account settings to route to the in-app download center without exiting the dashboard shell.
- **[Web] App Store iOS Download Hub & Platform Availability Status**: Streamlined web downloads to feature the live Apple App Store release (`id6804139119`) with an authentic App Store themed download badge for iOS and iPadOS. Replaced legacy direct binary downloads for desktop and Android with platform status cards labeling Android as "Under Development" and macOS, Windows, and Linux as "Coming Soon".
- **[Web] Top Header Cloud Sync Indicator Removal**: Removed redundant Cloud Sync indicators from page headers (inbox, dashboard, library, search, and mobile top bar) in favor of the dedicated sidebar status indicator.
- **[Web] Full-Width Sidebar Cloud Sync Indicator**: Updated the Cloud Sync indicator in the expanded sidebar to stretch full width with compact small corner radiuses (`rounded-lg`), matching the container geometry of neighboring plan and profile cards.
- **[CI/CD] Streamlined Workflows for Native & Next.js Platforms**: Removed legacy Flutter build and test jobs (`analyze-and-test`, `macos-release-contract`, `build-macos`, `build-windows`, `build-linux`, `build-android`, `build-ios`) from GitHub Actions workflows (`ci.yml` and `release.yml`). Dedicated active CI/CD to Next.js web application verification, TypeScript compilation, web unit tests, Cloudflare deployment, and Supabase notification contracts ahead of the transition to Swift and Kotlin native platforms.

### Added
- **[Web & Search] Ambiguous & Gemini-Powered Natural Language Search**: Added comprehensive natural language and ambiguous query resolution across Deep Search (`/search`) and Spotlight Search (`⌘K`). Supports typo tolerance (e.g. "cideo" → "video", "artical" → "article"), content type extraction, and rich date expressions ("saved in october", "between May and August", "last week"). Integrated server-verified Gemini AI semantic query understanding exclusively for Pro plan subscribers (`/api/ai/search`), featuring intelligent local heuristic fallback, parsed filter breakdown chips, and Pro upgrade indicators for free accounts.
- **[iOS] Pro Plan Gating for AI Model Configuration & Custom App Icons**: Gated custom AI model configuration (BYOK OpenAI, Anthropic Claude, custom Google Gemini, and search query refinement) and alternate app icon switching to LaterBox Pro subscribers. Free plan users retain the default LaterBox Cloud Gemini model and signature Charcoal icon, while attempting to select alternate icons, change providers, or configure custom AI keys displays an interactive Pro paywall sheet to upgrade.
- **[iOS] Cross-Platform Data Hydration & Local Data Conflict Resolution on Login**: On account sign-in, LaterBox now immediately inspects local device data. If existing guest or offline captures are detected, users are prompted with an interactive Liquid Glass dialog to either merge their local captures with their cloud account or discard local items and load a fresh catalog. The app automatically fetches the user's remote cross-platform items from Supabase, updates local collections and tags, re-schedules pending return notifications, and refreshes the catalog in real time.
- **[iOS] Expanded Themed & Pop Culture App Icons**: Greatly expanded the app icon collection with diverse themed variants across Gaming, Anime, Horror, Retro Gadgets, Animation, and Geek culture (Pixel Arcade, Cyber Mecha, Phantom Ghost, Retro Cyber Tape, Cosmic Pop, and Matrix Terminal) alongside the signature brand themes. Added category filtering in `AppIconSelectionView` and high-resolution universal icon assets.
- **[iOS] Alternate App Icon Selector & Settings Sub-Page**: Added custom app icon switching in Settings with a dedicated sub-page (`AppIconSelectionView`). Users can customize their home screen icon from six curated liquid glass and theme variants (Classic Charcoal, Midnight Obsidian, Emerald Forest, Cyber Neon, Amber Sunset, and Pure Monochrome) with live previews, active state badges, and instant device icon switching via `UIApplication.setAlternateIconName`.
- **[iOS & Web] Unified Build Version Synchronization & Dynamic iOS App Versioning**: Synchronized the Next.js build-time version bumper (`scripts/bump_version.js`) with the native iOS project (`laterbox-ios`), updating `MARKETING_VERSION` and `CURRENT_PROJECT_VERSION` across all Xcode targets, configuring extension Info.plist build-setting inheritance, and emitting `AppVersion.swift`. Updated the iOS Settings view to dynamically display the live app version and build number from `Bundle.main` with compile-time fallbacks.
- **[iOS] Local Storage & Data Management in Settings**: Added comprehensive storage visibility and cleanup controls in Settings. Users can view exact disk space used by the SwiftData vault, attachments, and URL media cache with a visual storage breakdown bar. Added one-tap tools to empty trash (permanently delete deleted items), clear kept and archived content no longer needed, find and resolve duplicate items, and purge temporary media cache, all backed by user confirmation safeguards and haptic feedback.
- **[iOS] Device Return Notifications & Direct Item Navigation**: Enabled device local notifications when scheduled items return to the inbox. Tapping a return notification seamlessly switches to the Inbox and immediately opens the returned item's details page. Ensured notifications are reliably registered across all save paths (quick capture, guided capture, Later AI, share extension, and schedule adjustments) with automatic due item promotion and notification cleanup.
- **[iOS] In-App Media Embeds, Markdown & HTML Reader for Item Details**: Added a rich in-app media and content viewer in `ItemDetailView`. Users can now view notes and captured web content rendered in GitHub Flavored Markdown or formatted HTML with an interactive format switcher (Formatted, HTML, and Raw Edit). Added inline playable video embeds for YouTube and Vimeo (`WKWebView` with playsinline iframe), an in-app Safari Reader view (`SFSafariViewController`) to read saved articles and links without leaving the app, and integrated QuickLook and PDF document previews for saved attachments and documents (`.pdf`, `.txt`, `.csv`, `.md`, images).
- **[iOS] Share LaterBox App Model Alignment & Relative Countdown Returns**: Synchronized the Share to LaterBox extension with the model selected in the main app's settings (On-Device Apple Intelligence, LaterBox Cloud Gemini, or BYOK custom OpenAI, Google Gemini, or Anthropic Claude). Added conversational relative return time understanding across both the Share extension and in-app Later AI (e.g., "in 10 minutes", "in 2 hours", "10m", "tonight", "tomorrow morning"), enabling instant scheduling with countdown badges, quick interval options, and live return confirmations.
- **[iOS] Clipboard Detection & In-App Slide-Down Save Notification**: Added automatic detection for recently copied links and text upon opening or switching to the app. Displays a floating top slide-down Liquid Glass notification banner with content preview, format icons, quick swipe-to-dismiss, and a "Save" action that instantly launches Later AI with the copied item pre-attached for conversational analysis, enrichment, and saving.
- **[iOS] AI Model Switching & BYOK Settings**: Added comprehensive Later AI model settings allowing users to switch intelligence providers between On-Device Apple Intelligence, LaterBox Managed Gemini, or bring their own API keys (BYOK) for Google Gemini, OpenAI, or Anthropic Claude. Added a model selector with popular defaults (gemini-2.5-flash, gemini-2.5-pro, gpt-4o, gpt-4o-mini, claude-3-7-sonnet, claude-3-5-haiku) and custom model inputs, live connection testing, shared App Group credential synchronization, and configurable semantic search query refinement across Later AI chat, auto-organization, and library search.
- **[iOS] Notification Permissions & Test in Settings**: Added a dedicated Notifications & Alerts section in the Settings page. Users can view current notification permission status, request authorization directly, open system Settings if denied, and dispatch a test return notification with haptic feedback to verify alert delivery and sound.
- **[iOS] Auto-Create Collections on AI Categorization**: Configured Later AI, Gemini remote model, on-device Apple Intelligence, and the AI Organizer to automatically create new collections in the user's Library whenever an item is filed into a new or non-existent category/collection. Synchronized `item.category` with `item.collectionName` and `item.collectionId`, ensuring AI-categorized items immediately appear under their respective Library collection folders and sync cleanly to the cloud.
- **[iOS & Web] Gemini Model AI as Primary Intelligence Engine**: Switched Later AI across the iOS application, AI Organizer, and Share to LaterBox extension to always prioritize Google Gemini (`gemini-3.8-flash`) as the primary AI model instead of the limited on-device engine. Configured deep link metadata prompting so Gemini receives enriched titles, creators, descriptions, and media details, enabling nuanced categorization, intelligent topic tags, accurate recommendations for where and what to use content for, with graceful on-device fallback if offline.
- **[iOS & Web] YouTube & Media Social Graph oEmbed Enrichment**: Upgraded link enrichment across `/api/enrich`, the native iOS `LinkMetadataLoader`, and the Share Extension to resolve YouTube links (`youtube.com`, `m.youtube.com`, `youtu.be`) via official oEmbed. Replaces generic fallbacks ("YouTube Video Playlist", "YouTube") with real video titles, creator/author channels, high-definition thumbnails, and semantic topic tags. Added generic title filtering so saved items always reflect the actual content.
- **[iOS] Dark-Themed Manual Item Capture in Later AI**: Redesigned `GuidedCaptureView` with a sleek dark aesthetic matching the in-app Later AI chat experience. Replaced the light background and unstyled fields with dark rounded containers, segmented progress capsules, format and category pill filters, interactive return-date cards, and quick cancellation back to the AI chat conversation.
- **[Android] Share to LaterBox Enrichment, URL Formatting & App Integration**: Upgraded the Android external share receiver (`ShareReceiverActivity`) to query `/api/enrich` upon saving links outside the app. Automatically strips tracking query parameters (UTM, si, igsh, fbclid), extracts real OpenGraph titles, site names, descriptions, and preview images, presents rich titles in the share confirmation dialog, and propagates structured metadata through `PendingShareQueue` to the Flutter app's inbox.
- **[iOS] Share Extension Later AI Parity & Interactive Question Dock**: Upgraded the iOS Share Extension interface to full parity with the main app's Later AI experience. Integrated cloud link enrichment via `/api/enrich` on shared links, intelligent conversational analysis, single-question pacing, and the interactive `LaterAIOptionsDock` with popup quick-action cards for scheduling returns and post-save actions. Added dark mode editing, custom date picker sheet, and seamless switching between quick option cards and the text composer.
- **[iOS] Link Social Graph & OG Image Enrichment on Save**: Integrated the Next.js `/api/enrich` endpoint with Later AI and the iOS sync engine. When saving anything containing a link, Later AI and the background sync coordinator automatically query the enrichment API to extract OpenGraph titles, social descriptions, site names, OG preview images, favicons, keywords, and content classification. Updated `RichMediaBanner` to render high-resolution OpenGraph preview images with stylish frosted scrims.
- **[iOS] Share capture and returns**: Save shared text, links, images, media, and files from other apps in a branded Later AI share sheet; durable attachments, scheduled Inbox returns, and local reminders.
- **[Android] Native Jetpack Compose Application**: Built a complete native Android application in `laterbox-android/` with Material 3 and signature LaterBox warm styling, offline-first Room database persistence, WorkManager background cloud sync with Supabase, Next.js Web API integration (`/api/system-status`, `/api/enrich`), the five core navigation tabs (Home, Inbox, Returns, Library, Settings), Quick Capture with real-time metadata enrichment, and Later AI conversational assistant.
- **[iOS] Local intelligence and guided capture**: Free on-device Later AI, staged manual capture, searchable tags and semantic matching; verified Pro access for Organizer and cloud sync. Gemini fallback is implemented but disabled for local-model evaluation.
- **[iOS] Later AI Swipe-Down Chat Drawer**: Added a gesture allowing users to swipe down from the top of any screen to dropdown-animate a full-screen sleek black "Later AI" chat interface inspired by ChatGPT mobile, complete with bottom chat input, interactive action buttons, prompt suggestions, and conversational UI.
- **[iOS] Biometric App Lock & Lock Screen Overlay**: Added security settings in Settings enabling Face ID, Touch ID, and device passcode protection. Introduced an ambient, frosted liquid glass lock screen overlay that secures user vault contents when the app is backgrounded or switched, requiring biometric authentication to unlock.
- **[iOS] App Store Plans & StoreKit 2 Integration**: Connected official App Store subscription products (`com.laterbox.pro.monthly` and `com.laterbox.pro.annual`) using Apple StoreKit 2 standards with real-time entitlement verification, automatic background transaction updates, and purchase restoration. Added a dedicated Apple-standard Plans view with monthly and annual options, 14-day free trial presentation, and proactive Pro status detection across the app.
- **[iOS] Liquid Glass Welcome, Onboarding & Authentication**: Added a dedicated single-screen welcome/onboarding experience with official branding assets, value propositions, and a native full-screen authentication flow with passwordless email OTP verification, guest mode access, and smooth state-driven navigation.
- **[iOS] App Display Name**: Configured the app display and bundle name to "Laterbox", matching the official mobile app branding on the home screen, app switcher, and system settings.
- **[iOS] Official App Icons & Themes**: Synchronized the official LaterBox primary app icons and alternate theme icon sets (Dark, Emerald, Monochrome, Neon, Sunset) into the native iOS app bundle.
- **[iOS] Native SwiftUI & Liquid Glass Application**: Built a complete native iOS application in `laterbox-ios/` with native Liquid Glass frosted aesthetics (`.ultraThinMaterial`, frosted cards, dynamic ambient orbs, and specular borders), SwiftData offline-first persistence, real-time bidirectional Supabase sync, and direct integration with LaterBox Web APIs (`capture`, `enrich-url`, and system status). Includes the 5 primary tabs (Home, Inbox, Returns, Library, and Settings), FIFO sorting, quick returns scheduling, collections drill-down, and floating quick capture.
- **[iOS] Returns hub and spaced tab bar**: The Returns tab now opens a focused hub for Today, Upcoming, Someday, and Inbox; the native tab bar has a breathing gap above it for a clearer mobile hierarchy.
- **[iOS] Native tab navigation**: iPhone navigation now uses a platform-native five-tab bar for Home, Inbox, returns, Library, and Settings, with the return views grouped under one clear destination.
- **[macOS] Unified desktop window chrome**: The native traffic-light header and LaterBox sidebar now share one continuous desktop surface, separating the app workspace cleanly below it.
- **[macOS] Transparent inactive Companion**: The notch companion no longer draws an inactive pill; it stays visually transparent until a copied item, save state, prompt, or drag interaction needs attention.
- **[macOS] Companion copied action bar**: Eligible clipboard captures now animate into a shallow, wide action bar below the menu bar, with Save on the left, a clear copied status, and a copy control on the right instead of a view-blocking notch prompt.
- **[macOS] Web-parity scheduled views**: Today, Upcoming, and Someday now share the web app’s focused header, search, format filters, grid/list switcher, richer empty states, and direct capture actions.
- **[Shared] Professional OTP email delivery**: LaterBox sign-in and confirmation emails now use the official hosted logo, inbox-preview metadata, accessible copy-friendly code styling, and app-side verification immediately after an eight-digit code is pasted or AutoFilled.
- **[macOS] Desktop-first welcome and sign-in**: Onboarding and passwordless sign-in now use a centered, window-aware desktop composition with clearer feature context, restrained illustration sizing, and consistently sized forms while retaining the compact mobile flow.
- **[macOS] Companion copy receipt and privacy controls**: The notch stays compact after an eligible copy, shows a clear copied receipt, and opens the save prompt only on hover or click. Watch Mode now controls clipboard monitoring, and the companion keeps a bounded, session-only recent-copy history that is never synced until an item is saved.
- **[macOS] Desktop capture flow**: Quick Capture now uses a macOS-specific staged capture interface while mobile retains its compact capture UI. Saved links are queued for metadata enrichment and attachment captures preserve their local metadata.
- **[macOS] Add Item modal**: The standard Save Item action now opens the same staged, centered desktop modal pattern as the web app instead of the compact chat composer.
- **[Shared] Platform release contract**: Future releases record affected platforms, customer-visible changes, migrations, known limitations, and verification evidence so Windows, mobile, web, and extensions can follow the same capability contract.

### Changed
- **[iOS] Permanent Shared Xcode Schemes**: Added shared version-controlled Xcode scheme definitions for `laterbox-ios` and `LaterBoxShare` under `xcshareddata/xcschemes/`, preventing schemes from disappearing or requiring manual recreation on fresh clones and IDE launches.
- **[iOS] Later AI Sequential Questions, Writing State & Interactive Options Dock**: Refactored Later AI conversational flow so the assistant asks questions one at a time with realistic "writing on its end" typing indicators. When choices are available (clarification, return scheduling, post-save actions), the text input automatically transitions into an interactive options dock with prominent pill popups directly above the bottom safe area. Tapping an option immediately sends it as the user's reply, clears the options, and prompts the assistant to continue smoothly while allowing unrestricted scrollback to review all previous conversation history.
- **[iOS] App Theme Alignment for Recent Captures, Return Cards & Item Details**: Restyled recent capture feed items, return schedule cards, and the item details page to strictly honor the LaterBox design language (`AppTheme`). Replaced legacy amber tints with signature pastel lime (`#E6EDB0`) and dark surface (`#181818`) accents, enhanced return schedule badges with "Due Today" urgency cues and "Someday" deferral pills, refreshed empty states, and redesigned item detail cards, notes editor, and metadata tags with polished liquid glass surfaces and high-contrast typography.
- **[Android] Light Mode Alignment & Official Brand Assets**: Restyled the entire Android application to match the signature iOS light mode design language, featuring the warm `#F7F5EE` canvas background, crisp white cards with subtle borders, signature `#E6EDB0` pastel lime accents, and deep charcoal text. Migrated official branding assets (`laterbox_logo`, `onboarding_hero`, `auth_hero`, and `laterbox_icon_green`) directly into the Android app across the Welcome, Auth, Home, Inbox, Returns, Library, and Settings screens.
- **[iOS] Later AI White Input Placeholder & Dark Color Scheme**: Updated the "Message Later AI..." chat input to display high-contrast, clearly visible white placeholder and typed text, and enforced dark color scheme across the keyboard and input controls.
- **[iOS] Later AI Safe Area Insets & Two-Stage Force Overscroll**: Adjusted Later AI top controls to strictly render inside the safe area below the notch and Dynamic Island. Added scroll-settle protection so scrolling up to the top of a page will not accidentally trigger the AI drawer on initial arrival, requiring a deliberate second pull with forceful overscroll to engage.
- **[iOS] Later AI Dynamic Component Top-Slide Animation**: Synchronized all AI interface elements (header chrome, conversational cards, and bottom composer) with the falling background drape, animating them down from the top edge on open and retracting them back up to the top on close.
- **[iOS] Later AI Top-of-Page Overscroll Trigger & Haptic Response**: Restricted the Later AI pull-down trigger strictly to when the user is at the very top of the page with no downward scroll remaining, preventing mid-page scrolling from firing the curtain and providing a crisp haptic feedback pulse upon engagement.
- **[iOS] Later AI Feathered Fading Edge & Smooth Animation**: Replaced the stroked edge with a multi-layered soft feathered gradient blur along the bottom curve, eliminating hard boundary lines for an organic fading mist transition that flows smoothly on both open and close.
- **[iOS] Later AI Universal Pull-to-Reload Trigger**: Updated the Later AI swipe gesture to trigger on a pull-down swipe anywhere on any screen like a pull-to-refresh reload, removing the top-edge origin constraint so the feather-flow chat drawer can be pulled down smoothly from any screen location.
- **[iOS] Later AI Feather-Flow Animation**: Redesigned the top swipe-down transition for Later AI with a custom curved curtain geometry ("feather-flow") where the center dips down deepest as the black surface cascades from top to bottom, replacing flat transitions with an organic fluid motion when swiping down from the top edge.
- **[iOS] Centered Authentication Form & Prominent Brand Logo**: Centered all login form elements, text descriptions, and input controls in AuthView, and significantly enlarged the Laterbox brand logo for a striking, balanced visual presentation.
- **[iOS] Guest Local Mode & LaterBox Plan Redesign**: Enforced 100% free local-only mode for guest users with cloud sync disabled, updated all page headers to display an interactive "Get Pro to sync" status pill for guests, and completely redesigned the LaterBox Pro plan card with clear tier benefits, pricing, and seamless upgrade flows.
- **[iOS] Settings Profile & Guest Card Redesign**: Redesigned the profile and guest info section on Settings with a centered layout directly on the canvas without an enclosing card container, featuring a green avatar background with black icon, centered titles and descriptions, and a full-width black Sign In button with white text for guest sessions.
- **[iOS] Settings Header Title Branding**: Added the uncontainerized top-level header row to Settings with the Laterbox icon-only green logo, bold "Settings" title, and sync status indicator, unifying header styling across all primary app tabs.
- **[iOS] Returns Header Title Branding**: Added the "Returns" title beside the Laterbox icon in the uncontainerized header on the Returns page to match the design language of Inbox and Library.
- **[iOS] User-Created Collections & Contextual Folder Actions**: Removed hardcoded default collections in favor of purely user-created folders, and added long-press contextual menus to collection cards enabling users to easily rename or delete folders with automated item reassignment.
- **[iOS] Library Cards App Theme Styling**: Unified all Library category cards (Favorites, Kept, Archived, Recently Deleted) and collection folder icons to strictly use the app's signature pastel green accent (`#E6EDB0`) and black icon styling.
- **[iOS] Library Navigation Cards & Collections Hub**: Redesigned the Library screen with a 2x2 grid of link cards for Favorites, Kept, Archived, and Recently Deleted that navigate to dedicated sub-pages, soft-delete item recovery, and a dedicated Collections section underneath featuring a '+ Create Collection' action with folder cards linking to collection sub-pages.
- **[iOS] Returns Header & Focused Filter Badges**: Redesigned the Returns screen header to remove the static page name title in favor of the clean brand icon and uncontainerized sync indicator, streamlined return segments to Today, Upcoming, and Someday only, and ensured all filter badges and card content never wrap awkwardly.
- **[iOS] Conditional Inbox Filter Tags**: Filter tags in the Inbox now only appear when matching items exist for that category, hiding zero-count filters and keeping the view focused and clean.
- **[iOS] Home Search Bar & Inbox Header Repositioning**: Added a dedicated search bar directly beneath the greeting on the Home screen for quick vault discovery, and repositioned the search icon in the Inbox header to the right of the sync status indicator.
- **[iOS] Inbox Minimalist Header & Icon-Only Branding**: Replaced the full brand logo with the green-background icon-only variant, placed a search icon directly beside the Inbox title, and removed the persistent search bar in favor of an on-demand search toggle.
- **[iOS] Inbox Uncontainerized Scrolling Header**: Moved the brand logo, Inbox title, and sync status directly onto the canvas at the top of the scroll view, removing the sticky liquid glass navigation bar so it scrolls naturally like the Home page header.
- **[iOS] Inbox Header Logo & Title Branding**: Removed the centered navigation title and plus button from the Inbox header, replacing them with the Laterbox brand logo and "Inbox" title aligned on the leading edge.
- **[iOS] Home Waiting For You & Coming Up Sections with Centralized Theme**: Added dedicated "WAITING FOR YOU" (inbox items) and "COMING UP" (scheduled upcoming returns) sections with themed cards and empty states on the Home feed. Introduced a centralized, configurable `AppTheme` system with simple master color variables to enable effortless whole-app theme customization.
- **[iOS] Home Page Feed Clean-Up**: Removed the AI inbox organizer banner card from the Home feed to keep the layout minimal, focused directly on preview statistics, current review item, and recent captures.
- **[iOS] Home Top-Level Scrolling Header**: Aligned the greeting on the top-left alongside the sync status and profile menu on the same top level inside the scroll view, allowing the header to scroll naturally without sticky navigation bar pinning or container clipping.
- **[iOS] Home Preview Counts & Brand Theming**: Focused Home preview statistics exclusively on "Returned Today" and "Waiting in Inbox" counts, styled with the app's signature green background (`#E6EDB0`) and black icons/text alongside a contrasting deep black card with crisp white icons/text.
- **[iOS] Home Header Simplification**: Removed the plus button from the Home top header and let the personalized greeting sit naturally on the canvas without any container, maintaining an uncluttered header with clean sync status and profile logout menu.
- **[iOS] Home Screen Header Overhaul**: Removed the brand logo and static title from the Home header in favor of a dynamic personalized greeting and user name. Replaced the sync status container with a clean theme-colored indicator and added an interactive profile menu with instant one-tap logout and guest session exit.
- **[iOS] Bottom Navigation Active Tab Tint**: Set the active tab item color in the bottom navigation menu to solid black for high-contrast clarity against the warm canvas background.
- **[iOS] Theme Refresh, Minimalist Welcome & Simple Sign-In Design**: Updated the app theme palette to use the warm canvas background (`#F7F5EE`) with the soft pastel green theme accent (`#E6EDB0`). Redesigned the Welcome screen with a prominent, enlarged hero illustration, concise copy, and solid black "Continue" action. Simplified the Sign-In screen to a clean, distraction-free minimalist layout matching brand specs with "Continue without account" guest access.
- **[iOS] Compact Header Navigation & Eliminated Top Spacing Gaps**: Moved view titles directly into proper native iOS navigation headers with inline display mode across Home, Inbox, Returns, Library, and Settings. Eliminated excess top padding and empty spacing above scroll views, ensuring immediate content visibility without awkward top gaps.
- **[iOS] Native Bottom Tab Navigation**: Replaced the custom floating pill tab bar with standard native iOS bottom TabView navigation across all 5 primary tabs (Home, Inbox with unread badge count, Returns, Library, and Settings), delivering native platform ergonomics and automatic safe-area scrolling.
- **[Shared] Build metadata**: Synchronized the release metadata to LaterBox 1.0.170 (build 172) across the native apps, web app, installer, and browser extensions.
- **[macOS] Balanced auth workspace**: Desktop auth now gives the product story more visual weight and centers a focused sign-in form with its supporting illustration in the right pane.
- **[macOS] Full-page onboarding and auth**: The desktop welcome, sign-in, and code-verification screens now use the complete app window instead of a floating, rounded container.
- **Lyrica Responsive Player & Synchronized Lyrics Embed on All Devices**: Added first-class support for Lyrica (`lyricarw.com`) music embeds and verified synchronized lyrics. Embedded tracks render a responsive 152px player iframe matching Spotify's sleek styling, accompanied by an interactive lyrics viewer that pulls synced and plain text lyrics directly from the public REST API (`/api/public/songs/[slug]/lyrics`) with timestamped verses and one-click lyrics copying across macOS, iOS, Android, and Web.
- **Web Library — Clickable Collections with Dedicated Drill-Down View**: Users can now click on any collection card in the Web Library to immediately open and view all saved links, notes, and references categorized within that collection. Includes item count badges, smooth grid/list views, and quick navigation back to all collections.
- **Web Session Recovery & 401 Error Prevention**: Fixed recurring 401 unauthorized errors in LaterBox Web by introducing automatic token refresh handling on PostgREST queries and validating sessions with the server on startup. Expired or revoked credentials automatically refresh or cleanly reset instead of spamming retry loops.
- **Sync Status Accuracy & AI Changes Revert Capability**: Fixed cloud sync indicator remaining stuck on 'Syncing 81%' by binding sync status to the live coordinator execution stream rather than static pending row counts, and auto-handling phantom attachments with missing local files. Added comprehensive revert/undo functionality to the AI Inbox Organizer, allowing users to cancel or roll back applied suggestions (collections, next steps, and return schedules) both individually and in batch.
- **Header & Sidebar — Remove Local Mode Text & Display Sync Progress in Pro**: Removed static 'Local Mode' text pills from the header omnibars (Inbox, Library, Search, Scheduling) and sidebar across both web and native desktop/mobile. In LaterBox Pro mode, dynamically display the real-time cloud sync indicator and sync progress (Syncing, Synced, Retry) with live status updates.
- **Professional AI Inbox Organizer — Proper Icons, Native Multi-Platform UI & Functional Action Dispatch**: Replaced informal emojis with curated Lucide icons in LaterBox Web (schedule badges, folder chips, suggestions, and checkmarks) and overhauled the native Flutter AI Organizer with a professional desktop dialog on macOS and responsive sheet on mobile. Added real functional action execution: automatically creating and assigning items to collections, appending AI-suggested next steps and tags to item notes, and rescheduling return dates directly to Drift and Supabase with live status feedback.
- **Inbox Sorting — First-Come, First-Served (FIFO) by Arrival Date**: Arranged inbox items by arrival date (`returnAt`), prioritizing items scheduled to return earliest. Items without a return date fall back to their capture date (`createdAt`), ensuring a consistent first-come, first-served review queue.
- **Compact Item Cards & Auto-Collapsing Content**: Reduced card heights across the inbox and library grids by tightening the grid aspect ratio from 0.70 to 1.18 and streamlining the media banner height from 140pt to 96pt. Titles and descriptions now intelligently clamp and collapse with clean ellipses when content exceeds the card bounds, and tags are compacted into a single overflow-protected row so cards remain sleek, balanced, and uniform.
- **Inbox Page & Cards Web Parity — Rich Widgets, Equal Card Sizes & Full Metadata**: Redesigned the Inbox screen to match LaterBox Web with top greeting and editable user display name chip, search pill with `⌘ K` indicator, view switcher, and local mode indicator. Added the top 3 summary cards row: 4-metric statistics (Items saved, To review, Starred, Processed), Continue Reviewing hero card with media preview, and AI Organize Beta card with suggestion triggers. Equalized item card heights in the grid view and upgraded cards with rich visual media banners, multi-platform tag chips, and a pinned bottom metadata footer featuring source platform branding and quick actions (Star, Keep/Done, Open Link, and More).
- **Item Detail Screen — Equalized Top Action Heights, Margins & Clean Content**: Added top margin and aligned the Back pill and top action controls with the content side margins inside a centered max-width container matching LaterBox Web. Equalized all button heights to 36pt (Back pill, Star, Status action, Collections, Copy, Open in Browser, and Delete) with vertical alignment, and removed redundant bottom 'Saved' and 'URL' tiles in favor of the rich content metadata header.
- **Item Detail Screen — Top Actions Bar & Add to Collection (Web Parity)**: Moved the Add to Collection button, Star, Keep/Archive/Done status action, Copy, Open Original, and Delete buttons to the top action header, matching LaterBox Web. Streamlined the content body fields so content and notes stay focused without bottom action clutter.
- **macOS Companion Notch — Reduce Top Shoulder Curves**: Reduced the top-left and top-right shoulder curves on the native macOS companion notch from an oversized 34pt flare down to a subtle 4pt curve with tight 6pt depth, giving the expanded notch a clean, sleek, native appearance that aligns cleanly with the MacBook display bezel.
- **Fix macOS Build — SafariExtension Linker Flags & Module Resolution**: Isolated `SafariExtension` from inheriting CocoaPods linker flags by explicitly clearing `OTHER_LDFLAGS = ""` in `macos/Runner.xcodeproj/project.pbxproj`, preventing extensions from attempting to link Flutter and Firebase frameworks. Resolved Clang module dependency scanning conflicts by enforcing CocoaPods over Swift Package Manager for macOS plugins.
- **iOS TestFlight Build 170**: Incremented the iOS bundle build number so the App Group-enabled release can be uploaded after build 169.
- **iOS-Only Release Trigger**: Release commits marked `[ios-only]` now build and submit only the iOS app, making TestFlight fixes faster without rebuilding unrelated platforms.
- **Fix iOS Share Extension Release Signing**: iOS release builds can now be dispatched independently, allowing the app and Share Extension provisioning profiles to be validated and published together without triggering unrelated platform releases.
- **Fix macOS Release CI Toolchain**: The macOS release workflow now uses the Xcode version supplied by the macOS 15 runner instead of forcing the older Xcode 16.2 toolchain, restoring compatibility with the current Flutter plugin sources used for App Store and TestFlight builds.
- **Fix macOS Build — Xcode 16.2 Swift Compile Errors**: Added `SWIFT_STRICT_CONCURRENCY = minimal` and `SWIFT_VERSION = 5.0` to all Pods via the macOS Podfile `post_install` hook. Bumped `in_app_purchase_storekit` to `0.4.13` and `in_app_purchase` to `3.3.1`. Fixes SwiftCompile failures in `flutter_local_notifications` and `in_app_purchase_storekit` caused by Xcode 16.2's stricter Swift 6 concurrency enforcement.
- **Fix iOS Share Extension — App Group Container**: Regenerated iOS App Store and Share Extension provisioning profiles with the `group.pro.micorp.laterbox` App Group capability enabled. Sharing items to LaterBox from other apps on iOS now correctly stores captures in the shared container so the main app can read them.
- **Fix Session Recognition in Sidebar and Settings**: Fixed an issue where the app displayed 'Guest Mode' and 'Sign In / Sync' in the sidebar and settings even while logged in with a valid session. Authenticated accounts are now instantly recognized on app launch and login, ensuring the user's avatar, email, and subscription details are properly rendered.
- **Immediate User Info, Display Name Detection & Catalog Sync on Login & App Open**: On sign-in, LaterBox immediately fetches fresh account metadata from Supabase to detect if a display name already exists, bypassing the display name prompt for returning users while prompting new users. It immediately initiates a full sync of items, collections, notes, and metadata on login, and refreshes the catalog whenever the app opens or resumes.
- **Simplified Onboarding & Auth Flow**: Replaced the multi-section welcome page with a clean, single-screen onboarding view. Unified sign-in and sign-up into a single email-first OTP flow — enter email, receive code, done. Removed password fields, separate signup page, and forgot password flow. Added slide-from-right push animation between onboarding and auth screens. Updated web login page to match the same passwordless flow.
- **CI: Fix macOS Build — SafariExtension & ShareExtension Code Signing**: Set `CODE_SIGN_STYLE = Manual` and cleared `CODE_SIGN_IDENTITY` for SafariExtension and ShareExtension Release/Profile build configurations in `macos/Runner.xcodeproj/project.pbxproj`. Prevents Xcode from attempting automatic provisioning profile lookup when `CODE_SIGNING_ALLOWED=NO` is passed by the CI xcodebuild invocation.
- **Redesigned Item Detail Page with Rich Content Banners**: Upgraded the mobile item detail page to match the web's rich multi-platform identification. Added content-type-specific banners for PSD/design files (vibrant gradient with Ps icon), PDF documents (simulated document sheet), Videos (hero cover with play badge), Music (album art with floating play button), Notes (paper squircle), and Articles (Notion branding). Added metadata top bar with favicon, domain, time ago, and status badge. Added inline collections pill bar, hashtag tag chips, styled amber captured highlight section, and platform-branded footer with contextual Open CTA (Open in Spotify, Watch on YouTube, Open in Notion).
- **Fixed Search Close Navigation**: Search close button now correctly returns to the source route (inbox or home) using GoRouter's extra parameter instead of relying on canPop/pop which failed inside ShellRoute.
- **Updated Guide & Tutorial Pages**: Overhauled the LaterBox Guide (`/guide`) and in-app Tutorial (`/tutorial`) to faithfully present LaterBox's calm return workflow (Universal Capture, Intentional Return Scheduling, Out-of-Sight Local Vault, and Timely Resurfacing). Updated the keyboard shortcuts cheat sheet to reflect the new `Control + Option + L` (`⌃⌥L`) capture shortcut and `Command + K` (`⌘K`) Spotlight search navigation, added comprehensive guidance on multi-platform rich formats (Design Files, PDFs, Videos, Music, Notes, Articles), and documented the Guest Mode demo card management controls.
- **Control + Option + L Shortcut to Open Quick Capture on Mac & Web**: Configured the global web keyboard shortcut on Mac (`Control + Option + L` / `⌃⌥L`, and `Ctrl + Alt + L` on PC) to summon the Quick Capture modal from anywhere in the application. Added a keyboard shortcut indicator badge (`⌃⌥L`) and tooltip to the 'Save Item' sidebar button, and updated keyboard shortcuts guides.
- **Rebound Cmd+K Shortcut to Search Instead of Create Item**: Reassigned the global `Command + K` / `Ctrl + K` shortcut to search interactions instead of opening the item creation modal. Pressing `Cmd + K` dynamically checks the active view: if an on-page search bar or filter input is present (such as in Inbox, Library, Today, Upcoming, Someday, or Deep Search), it focuses and selects the input; if no search bar is available on the current page (or when clicking the top dashboard omnibar), it opens an instant, Spotlight-style Search Modal with real-time vault queries, content format filters, quick navigation, and full keyboard navigation.
- **Accurate Cross-Tab Schedule Data Distribution Across Home, Inbox, Upcoming & Someday**: Ensured items on `/home`, `/inbox`, `/today`, `/upcoming`, and `/someday` faithfully reflect their actual scheduled states rather than concentrating all items into a single view. Distributed guest demo items across Returned Today, Upcoming (Tomorrow, Weekend), and the Someday Vault, and updated the home dashboard metric counters and timeline widgets to dynamically calculate counts from live scheduled data.
- **Removed Sidebar Collapse Icon**: Removed the sidebar collapse chevron toggle button from the application sidebar header (`AppSidebar.tsx`), keeping the sidebar stably expanded with clean brand presentation.
- **Multi-Platform Identification & Rich Previews on Item Details Page**: Upgraded the item details page (`/item/[id]`) with the same rich multi-platform identification and preview architecture found on item cards. Includes dedicated visual media banners for Photoshop/design files (vibrant gradient with Adobe `Ps` squircle and `• Design File` badge), PDF documents (simulated document sheet with red `PDF` badge and interactive viewer), Videos (hero cover thumbnail, `youtube.com` domain pill, and `▶ Video` badge), Music (Spotify album artwork with floating play button and `♪ Music` badge), Notes (paper squircle and `• Note` badge), and Articles (Notion branding with `Article` badge), complete with tag chips and platform actions.
- **Expanded Spacing Between Search Bar and Greeting Title**: Added generous vertical breathing room between the top search omnibar and the greeting header on the home dashboard (`/home`), establishing a cleaner visual hierarchy and preventing compressed layout above the greeting title.

### Added
- **Inbox device notifications**: Add opt-in scheduled-return and remote-save notifications across native apps and web, with local reminders and configurable cloud push delivery.
- **Personalized Display Name for Authenticated Users**: Added optional display name input after email OTP verification on both mobile and web. Users can enter a name during sign-up or skip it; LaterBox falls back to the email prefix. Display name persists via SharedPreferences (mobile) and localStorage (web), and is shown in the home greeting. Users can tap the greeting to update their name anytime.
- **AI Inbox Organize with Gemini**: Connected the 'AI organize Beta' card on `/inbox` directly to the Google Gemini API using the configured model and API key. Clicking 'Get suggestions' prompts Gemini to analyze current inbox items and recommend contextual tags, appropriate collections, actionable next steps, and return schedule recommendations. Features a dedicated AI Organize Modal with 1-click individual and bulk application to assign collections, record actionable notes, and reschedule items.
- **Clear Demo Cards & Start Fresh in Guest Mode**: Added a "Clear Demo Cards (Start Fresh)" button to `/inbox`, `/home`, and `/settings` for guest mode and local users. Users can now clear the pre-seeded demo cards with a single click to start with a fresh, empty workspace, with an option to restore them anytime.
- **Redesigned Create Item Modal with Multi-Step Capture Flow**: Overhauled the web create modal (`QuickCaptureModal.tsx`) to match the signature aesthetics of the 'LaterBox is always one shortcut away' card (`rounded-[32px]`, `border-2 border-[#171711]`, clean white canvas, bold typography, and `#e6edb0` pill states). Introduced a 3-step progressive workflow (`1. Capture` for content and type pills, `2. Schedule` with signature return presets and friendly preview, `3. Details & Attachments` for file badges and tags) alongside immediate 1-click capture, keyboard shortcuts (`⌘+Enter`, `Esc`), and celebratory slide-up `SAVED.` green card animation.
- **Personalized User Name for Local & Guest Mode**: Replaced the hardcoded 'Abhishek' greeting on `/home` and `/inbox` with an interactive user name prompt and persistent local storage (`laterbox_user_name`). Users in Guest Mode and local users can now enter and edit what LaterBox calls them directly inline from the greeting header, with real-time synchronization across `/home`, `/inbox`, and the sidebar profile card.
- **Sticky Marketing Header on Scroll**: Made the marketing header stick to the top of the viewport during page scroll with a frosted glassmorphism backdrop blur (`bg-[#f7f5ee]/90 backdrop-blur-md`) and a subtle lower border, ensuring navigation links and launch actions remain accessible across long landing page content without obstructing page readability.
- **Responsive Mobile Preview Scaling**: Added responsive proportional scaling to both marketing dashboard previews (Hero and 'Designed to stay out of your way' showcase). Mockups preserve their fixed desktop layout, side-by-side dimensions, and proportions on mobile screens, smoothly scaling down to fit viewport widths without reflowing.
- **Web Landing Page Hero Dashboard Preview Alignment**: Aligned the hero dashboard preview dimensions and container styling to match the 'Designed to stay out of your way' showcase section (`max-w-6xl mx-auto rounded-[32px]`), removing the macOS traffic lights top bar and bottom status bars, while retaining the floating 'TRY IT ↓' indicator.
- **Web Landing Page Pre-Footer Border**: Removed the dividing line border between the 'One Unified Vault Across All Your Devices' section and the 'Drop it now. Deal with it later.' pre-footer CTA section for a seamless white flow.
- **Web Landing Page Pre-Footer CTA White Background**: Updated the pre-footer download CTA section to use a clean white section background (`bg-white`) matching the preceding section while keeping the dark container card background.
- **Web Landing Page 'Designed to stay out of your way' Section**: Restored the 'Designed to stay out of your way.' app dashboard showcase section on the marketing landing page alongside the hero interactive preview.
- **Web Landing Page Pre-Footer CTA Background**: Updated the "Drop it now. Deal with it later." pre-footer download section to remove the section background and ambient bloom overlay, keeping solely the clean black container card background.
- **Web Landing Page Hero Dashboard Preview**: Replaced the live guest mode iframe in the landing page hero section with the native, interactive LaterBox dashboard mockup (sidebar navigation, + ADD TO LATERBOX trigger, omnibar with Ctrl+K, returned today metrics with Photoshop/PDF badges, timeline items with clock timestamps, quick drop zone, and next return preview).
- **Web App Components & Design System Alignment**: Aligned remaining web application pages (/today, /upcoming, /someday, /library, /search, /settings, /plans) and shared modals with the signature LaterBox welcome page design reference and functional claims. Added the Someday Vault showcase view with rich format cards and filtering, the 'When later becomes now' Today view with direct return actions and quick snooze presets, an upgraded Library and Deep Search with format filter chips, and added 'Your LaterBox. Your rules.' custom return schedules and local-first SQLite status diagnostics to Settings.
- **Marketing Header Static Top Layout**: Removed the scroll listener, floating shrink animation, and logo hover scale effect from the marketing header, making it stationary at the top of the page with a clean layout and no animations.
- **Web Inbox Page & Rich Card Formats Redesign**: Completely redesigned `/inbox` matching the design mockup. Added support for rich card formats including Design File cards (gradient artwork with `Ps` squircle and `◎ Design File` badge), PDF document cards (simulated document page with realistic text lines and red PDF badge), Video cards with rich OG images, domain badge, and red `▶ Video` badge, Note cards with bullet snippets and `◎ Note` badge, Music cards with album artwork, floating play button, and Spotify badge, and Article cards with Notion badge and reading summary snippet. Added top widget bar with 4-column metric stats (Items saved, To review, Starred, Processed), "Continue reviewing" card, "AI organize Beta" card with suggestions button, back button, search with `⌘ K`, grid/list toggle, `• Local Mode` badge, sort selector, and aligned sidebar with `+ Save Item` and `Free Plan` card.
- **Home Dashboard & Sidebar Active State Alignment**: Redesigned the home page dashboard and sidebar active state to match the design screenshot. Features a flush vertical black indicator bar on the active sidebar item, soft-green counter badges, top search omnibar with `Ctrl+K`, greeting ("Good morning, Abhishek. Here is what needs your attention."), returned and inbox metric cards with file badges (Photoshop, PDF, Google), timeline schedule cards with clock timestamps under "WAITING FOR YOU" and "COMING UP", interactive "QUICK DROP" dashed box with upload squircle and browse button, "NEXT RETURN", and "SOMEDAY" sections.
- **Web Landing Page Pre-Footer Download CTA**: Redesigned the final pre-footer CTA section with a sleek black-background command card featuring the "Drop it now. Deal with it later." headline, dual "DOWNLOAD FOR WINDOWS" and "DOWNLOAD FOR MAC" action buttons, "Free • Offline • No account required" guarantee, and Nexaura Dev attribution.
- **Web Landing Page 2-Column FAQ Showcase**: Added the clean two-column FAQ section featuring 13 core questions (offline-first SQLite, privacy, file handling, scheduling, pricing, and cross-platform support) with interactive plus/close toggles matching the design mockup.
- **Web Landing Page 'You don't need to do everything now.' Statement Showcase**: Added the core philosophy statement section featuring "You don't need to do everything now. You just need to know you won't forget it later.", tagline, and signature accent divider.
- **Web Landing Page 'The Ultimate Windows Productivity Organizer' Showcase**: Added the interactive desktop organizer feature tour section featuring 8 capability tabs (Capture, Schedule, Return, Open & Do, Snooze, Search, History, Someday) with workflow details and interactive state switching.
- **Web Landing Page 'Less Mental Clutter' Dark Showcase**: Added the dark statement section featuring the "Less mental clutter. Not more software clutter." headline, quiet-utility philosophy subtitle, and visual comparison (Tabs, Bookmarks, Notes, Reminders, Desktop clutter vs LaterBox tray icon).
- **Web Landing Page 'Your things stay where they belong.' Showcase**: Added the local-first privacy & offline core showcase section featuring "Your things stay where they belong." headline, the 'ON YOUR COMPUTER.' badge, 3 architecture cards (100% Offline Core, No Account, Local-First), and key guarantee pills.
- **Web Landing Page 'One Shortcut Away' Animated Showcase**: Added the animated quick capture showcase section demonstrating keyboard-summoned capture with an interactive 3-phase typing, scheduling, and "SAVED." transition loop.
- **Web Landing Page 'Your LaterBox. Your rules.' Showcase**: Added the customization & preferences section showcasing user rules (Startup, System Tray, Themes, Quick Capture, Reminders, Local Data) paired with an isometric 3D perspective app composition and capture-funnel illustration.
- **Web Landing Page 'Designed to stay out of your way' Showcase**: Added the desktop app showcase section featuring the "Designed to stay out of your way." headline and an interactive full dashboard app window mockup (sidebar counters, returned today metrics, quick drop zone, and item timeline).
- **Web Landing Page 'Someday Vault' Showcase**: Added the "Some things don't need a deadline." showcase section with an interactive stacked deck of Someday cards (movies, books, courses, ideas) with zero deadline pressure.
- **Web Landing Page 'Not Another To-Do List' Showcase**: Added the "Not another to-do list." capability section demonstrating LaterBox returning the actual items (PSD files, YouTube links, client project folders, tasks, and ideas) with direct launch action pills.
- **Web Landing Page 'When Later Becomes Now' Showcase**: Added the dark statement section featuring the "When later becomes now." headline with serif italic typography and a dark returned-card notification mockup.
- **Web Landing Page 'How It Works' 4-Step Workflow**: Added the 4-step workflow storytelling section (Drop it, Choose when, Forget about it, It comes back) with interactive mockups and scroll-active step highlighting.
- **Web Landing Page Scroll Convergence Section**: Added an interactive scroll-driven animation section where scattered digital items (YouTube links, PDFs, PSDs, invoices, screenshots, notes) converge into the center as 'Later shouldn't mean lost' transforms into 'One place for everything later.'
- **Web Landing Page 'Later' Problem Section**: Added the "We all have a place called Later" problem statement section directly under the hero section, featuring behavioral cards for "Watch later", "Bookmarks", "Downloads", and "Open tabs".
- **Custom Return Time for Dynamic Island & Share Extension**: Added custom date and time scheduling to the iOS Dynamic Island companion modal and enhanced the custom time picker in the iOS Share Extension confirm modal.
- **Native ActivityKit Live Activities**: Added native iOS Dynamic Island Live Activity support via ActivityKit with compact leading/trailing, minimal, and expanded interactive views for share receipts and captures.
- **iOS Dynamic Island & Notch Companion**: Dynamic Island & Notch companion for iOS that expands to prompt user when copied content is detected (with quick "When" scheduling) and confirms saved items and share receipts directly from the Dynamic Island / Notch.
- **iOS Share Extension 'Choose When' Picker**: iOS Share Extension now prompts the user to choose when to return the item (Inbox, Later today, Tomorrow, Weekend, Someday, or custom date/time) before confirming.
- **iOS Share Extension App Group & Error Handling**: Enhanced shared storage reliability with atomic container writes, file protection, and explicit error diagnosis in the UI if App Group sharing or saving fails.
- **Video Attachment Player & Queue Mode**: Added a custom in-app video player for video attachments featuring custom play/pause icons, interactive progress scrubber, elapsed/total duration, and a Queue Mode with playlist drawer, auto-advance, and skip controls for multiple video attachments.
- **Web-Styled Search Icon**: Added a rounded search button (`⌘K`) in the Home dashboard header matching the web interface.

### Fixed
- **Web Mobile Layout**: Fixed mobile header layout in Next.js web app to be fully responsive, prevent overflowing action buttons, and fit mobile screens with safe-area insets.
- **Web Downloads**: Fixed terminal CLI quick script snippet command and copy action on download page.
- **iOS Dynamic Island Overlay**: Fixed a missing Overlay assertion error by removing the tooltip from the overlay close button and providing an Overlay widget ancestor.

### Removed
- **Web Landing Page Metrics Bar**: Removed the 4-item performance metrics bar (< 10ms SQLite, 100% Offline-First, 7 Platforms, 0 Trackers) from the landing page.

### Changed
- **Web Landing Page 'LaterBox is always' Slide-Up Fill Animation**: Re-engineered the saved animation to perform a continuous within-component slide-up color fill (revealing 'SAVED.') instead of switching components, adhering to the signature web green theme (`#e6edb0`).
- **Web Landing Page Green Theme Palette Alignment & Section Cleanup**: Aligned all showcase sections (One Shortcut Away, Your Things Stay, Less Mental Clutter, Ultimate Windows Organizer, and Core Philosophy Statement) to strictly adhere to the signature LaterBox green web theme palette (`#e6edb0` sage/lime accent, `#171711` deep graphite, and warm paper), removing orange styling, and cleaned legacy redundant feature sections for a streamlined landing page flow.
- **Web Landing Page Theme Alignment**: Replaced orange color accents across marketing showcase sections and hover states (problem quote cards, 4-step workflow, statement sections, and dashboard mockups) with the native LaterBox web theme palette (deep graphite `#171711`, warm paper `#f7f5ee`, and lime/sage accent `#e6edb0`).
- **Landing Page 'Later' Quote Cards**: Added subtle tilt rotations to problem cards with smooth straighten-on-hover animation and luminous border highlight.
- **Web Landing Page Hero**: Updated headline to "Drop it now. Deal with it later.", updated subtext, added "TRY IT ↓" preview indicator, and embedded a real live guest mode application sandbox adhering to the web theme palette.
- **Web Attribution**: Updated author attribution to MiCorp ([micorp.pro](https://micorp.pro)).
- **iOS Clipboard Capture Notification**: Positioned the clipboard capture notification and confirmation card directly under the notch and Dynamic Island.
- **macOS App Icon**: Updated macOS app icon to use the white app icon with black icon in light mode, and pure black background with white icon in dark mode.
- **Desktop Quick Capture Shortcut**: Updated default global capture shortcut to Control+Option on macOS (`⌃ ⌥ Space`) and `Ctrl + Shift + L` on Windows.
- **macOS Title Bar**: Unified title bar and traffic light area into a single solid color by making the titlebar transparent with a matching background.
- **Desktop Sidebar Redesign**:
  - Expanded sidebar width to 268px for a spacious desktop layout.
  - Aligned brand header, typography, and color tokens with web UI (`#F7F5EE` light, `#161614` dark).
  - Taller 42px tab pills with 18px icons and bold typography.
  - Removed hover background/color states on unselected sidebar items.
  - Removed sidebar collapse toggle chevron icon.
- **Home Dashboard**: Removed duplicate greeting in mobile body to keep only the single bold greeting in the AppBar header.
- **Home Dashboard**: Summary cards now show "Waiting in Inbox" and "Returning today" side by side, with "Upcoming" stretching full width below.
- **Home Dashboard**: Mobile AppBar title now shows the greeting (e.g. "Good morning.") instead of "Home".
- **Settings**: Version display now reads the real device build version via PackageInfo instead of a hardcoded string.
- **Settings**: App Icon section is now only visible on iOS devices.
- **Item List Rows**: Show scheduled return time instead of relative timestamp when a return time is set.
- **Item Cards**: Show scheduled return time instead of relative timestamp in card views when a return time is set.
- **Home Dashboard**: Show next scheduled return time in the Upcoming summary card.
- **Quick Capture Modal**: Made "Choose when · <time>" text white for clean contrast against the modal backdrop.
- **macOS Notch Companion**: Custom collapsed pill shape with minimal top corners and full-round bottom corners.
- **Desktop Sidebar**: Added hover state and pointer cursor on interactive sidebar links.
- **macOS Home Header**: Removed redundant "Home" AppBar title on macOS and desktop platforms in favor of a clean greeting header.
- **Sidebar Navigation**: Removed redundant "Search" tab from sidebar navigation in favor of the header search button and `⌘K` shortcut.
- **Apps Download Link**: Desktop sidebar "Apps" link now points directly to the external download page (`https://laterbox.dev/download`).
- **Platform Architecture**: Removed legacy Flutter web build configuration and web-specific updater services in favor of the dedicated `laterbox-web` Next.js application.
- **Download Page**: Download page now only shows iOS and Android downloads. macOS, Windows, Linux, and browser extension downloads are hidden for now.
## Unreleased

- **[iOS Share] Add rich previews for shared files**: Images and documents now show visual previews or type-specific cards with filename and file metadata before saving.
- **[iOS] Sync Pro attachments through Cloudflare R2**: Upload captured images, documents, and files to the existing attachment bucket and download them on other signed-in Pro devices.
- **[iOS] Lower minimum OS to iOS 17 and defer AI providers**: Removed Apple Intelligence and unfinished cloud/custom AI runtime paths, preserved the assistant-style capture UI with deterministic local responses, and marked provider switching as coming soon.
- **[iOS Controls] Native Quick Save control for iOS 18 Control Center and Shortcuts**: Quickly save links and notes via a top banner dialog without opening the app.
