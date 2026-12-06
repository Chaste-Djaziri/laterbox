# LaterBox Dashboard (`app.laterbox.dev`)

Standalone Next.js workspace deployed as the `laterbox-dashboard` Cloudflare Worker using OpenNext. The parent application handles marketing, docs, admin, and legacy native/billing API endpoints.

## Local development

```sh
cd laterbox-web/laterbox-dashboard
npm ci
npm run dev
```

Runs on http://localhost:3001. Run the parent application separately on port 3000.

## Cloudflare checks

```sh
npm test
npm run cf:build
npx wrangler deploy --dry-run
npm run preview
```

These commands do not deploy production. `preview` runs the Worker locally; the internal legacy API binding needs the web Worker available for integration tests.

## Production

See [Cloudflare deployment and domain cutover](../../docs/deployment.md). Use the same Cloudflare account as `laterbox-web`, with the dashboard's own runtime secrets. Never commit `.env` or `.env.local`.

`node scripts/cloudflare-production.mjs validate` validates the ignored production `.env` without printing secrets. The `cf:sync-secrets` and `cf:deploy-production` scripts change the live Worker; only run them after the cutover prerequisites are satisfied.
