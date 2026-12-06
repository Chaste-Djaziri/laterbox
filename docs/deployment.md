# Deployment

## Web: two Cloudflare Workers

Both Next.js projects are in the same repository and use independent npm lockfiles and OpenNext configurations.

| Setting | Marketing, docs and admin | Dashboard |
| --- | --- | --- |
| Worker name | `laterbox-web` | `laterbox-dashboard` |
| Root directory | `laterbox-web` | `laterbox-web/laterbox-dashboard` |
| Build command | `npm run cf:build` | `npm run cf:build` |
| Deploy command | `npx opennextjs-cloudflare deploy` | `npx opennextjs-cloudflare deploy` |
| Custom domains | laterbox.dev, www.laterbox.dev, docs.laterbox.dev, admin.laterbox.dev | app.laterbox.dev |

Use Node.js 22. In each project root, run `npm ci`, `npm test`, `npm run cf:build`, and `npx wrangler deploy --dry-run` to validate locally. Local builds may load development values from `.env.local`; do not publish those artifacts. Use CI for production builds.

### Environment variables

The two Workers do not share secrets automatically, even though both use the same Supabase backend. Configure the dashboard runtime separately in Workers & Pages → laterbox-dashboard → Settings → Variables and Secrets. For client-side Next.js configuration, set the production public values also at build time (GitHub repository variables/secrets or Cloudflare Workers Builds).

- Required shared backend settings: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`. Never expose the service role key in client-side configuration.
- Dashboard billing and referral settings: `WHOP_COMPANY_API_KEY`, the 14 `WHOP_*_REFERRAL_TRIAL_PLAN_ID` values, `WHOP_CLIENT_ID`, `WHOP_CLIENT_SECRET`, `WHOP_BUSINESS_ID`, `WHOP_OAUTH_REDIRECT_URI`, `EARN_OAUTH_COOKIE_SECRET`, and `EARN_CRON_SECRET` (where applicable). The standard production plans and Whop environment are already declared in Wrangler.
- **Authentication email:** configure `RESEND_API_KEY` on both Workers, optionally `RESEND_AUTH_FROM_EMAIL` (defaults to `LaterBox <noreply@auth.laterbox.dev>`). The sender domain must be verified with Resend. The dedicated auth.laterbox.dev sender must be verified and permitted by the sending API key. The override can be set to another verified LaterBox sender when needed. Web, iOS and macOS request login, signup and resend codes through `/api/auth/otp`; the native apps use `https://app.laterbox.dev/api/auth/otp`. Deploy the updated Workers before releasing new native builds. OTP delivery fails closed if Resend or the `AUTH_OTP_IP_LIMIT` / `AUTH_OTP_EMAIL_LIMIT` Worker bindings are missing; Supabase is still responsible for OTP verification and sessions.
- Other features use `GEMINI_API_KEY` and optional monitoring, push and auth configuration. See the dashboard's production helper and `.env.example`. Store credentials as encrypted Worker secrets, not build-time variables.
- Apple, Google and Whop webhook handlers remain on the existing web Worker. The dashboard's allowlisted legacy API route uses the `LEGACY_WEB_API` service binding to forward original requests to that Worker. Keep existing webhook URLs unchanged.

### First production cutover

1. Use the same Cloudflare account that owns the existing web Worker and the laterbox.dev zone. Create the `laterbox-dashboard` Worker without attaching the production hostname yet. Configure its runtime secrets. Keep the existing web Worker's credentials intact.
2. Build the dashboard with production values, validate a non-production hostname or local Worker preview, and verify authenticated flows, billing, and legacy API forwarding. The live web Worker must be available to the service binding.
3. In a coordinated cutover, remove `app.laterbox.dev` from the web Worker and attach it to the dashboard Worker. Deploy the two checked-in Wrangler configurations. If a custom domain conflict occurs, resolve the ownership in the Cloudflare dashboard; do not delete the live web Worker. Keep the old deployment available for rollback.
4. Verify `https://laterbox.dev/api/health` reports `laterbox-web` and `https://app.laterbox.dev/api/health` reports `laterbox-dashboard`, along with successful login, billing and signed webhook delivery. Check admin and docs domains.
5. For rollback, restore the original deployment and move the app custom domain back to the original web Worker. Worker code rollback alone does not necessarily restore domain routing.

### Automatic deployments

**GitHub Actions (existing release workflow):** `.github/workflows/release.yml` builds both projects, uploads separate Worker artifacts, and verifies both production commit revisions. Set repository variable `CLOUDFLARE_SPLIT_READY=true` only after initial domain ownership and secrets are configured. Until then, the workflow builds without deploying. Configure `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` as before; the token must have permission to deploy both Workers and manage the zone's Worker routes.

**Cloudflare Workers Builds (alternative):** connect both Workers to the same GitHub repository, select branch main, and use the separate root directories, build and deploy commands in the table. Configure production public variables in each Worker's build settings, separately from runtime secrets. If using Workers Builds for production deployments, leave `CLOUDFLARE_SPLIT_READY` unset to prevent competing GitHub Actions deployments. The existing Apple configuration step in GitHub Actions will also be disabled; preserve or manage its credentials separately.

## Apple

Open `laterbox-ios/laterbox-ios.xcodeproj` and select `laterbox-ios`. `.github/workflows/ios.yml` runs native tests, validates signing, archives the app and share extension, uploads to TestFlight, and attaches the IPA to the shared GitHub Release. See [the native CI guide](../laterbox-ios/ci/README.md).

The current release scheme targets iOS. macOS-specific source does not by itself establish a signed macOS product; configure and validate a native macOS release target before publishing.

## Android

Open `laterbox-android/` in Android Studio using JDK 17 and SDK 36. Configure public Supabase client values in ignored `local.properties`, then build a signed Android App Bundle using Android Studio. Configure release signing and Play Console separately.

## Extensions and backend

Build browser bundles from `laterbox-extension/` using `npm run build:all`. The Safari host remains in `safari_app/`; the Xcode Cloud post-clone hook builds and copies its extension assets.

Deploy migrations and functions from `supabase/` using the project's existing Supabase workflow. Preserve Row-Level Security and keep service credentials server-side.

Windows and Linux native packaging is future work; the legacy platform runners and packaging scripts have been removed.

## Android automation

`.github/workflows/android.yml` runs Gradle tests and produces AAB/APK artifacts. Main-branch release runs attach Android files to GitHub Releases and submit to Play when service-account credentials are configured. See [Android release setup](../laterbox-android/README.md).

## Extension automation

`.github/workflows/extensions.yml` validates types, tests capture behavior, and runs `npm run package`. It uploads browser ZIP artifacts and attaches them to GitHub Releases on eligible main runs; browser-store publication remains a separate step.

## Web release triggers

The web workflow watches web source, extension source, root `version.json`, release scripts, the changelog, and its own workflow on main pushes. Supabase changes also trigger PR contract checks. Inspect `release.yml` before relying on a backend-only push to deploy anything.

Every platform workflow uploads `CHANGELOG.md` as a build artifact and includes it in the shared GitHub Release. `scripts/prepare_release_assets.sh` carries forward assets already present on the current release and then the previous non-draft release, so a web-only, iOS-only, Android-only, or extension-only build does not remove the other platform downloads.

## Build output locations

Web CI retains separate `.open-next/` outputs for both Workers; Android retains APK, AAB, and R8 mapping artifacts; extension ZIPs are built under `laterbox-extension/dist/`. Apple output handling is documented in the [native CI guide](../laterbox-ios/ci/README.md).
