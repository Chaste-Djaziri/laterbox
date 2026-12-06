# LaterBox Dashboard (`app.laterbox.dev`)

Standalone Next.js application for the authenticated LaterBox web workspace, separated from `laterbox-web` (marketing, docs, admin) so each website can be deployed independently on Vercel with its own domain (`app.laterbox.dev` vs `laterbox.dev`) without subdomain-routing middleware.

## Development

```sh
cd laterbox-web/laterbox-dashboard
npm install
npm run dev
```

Runs on `http://localhost:3001` by default so it can run alongside `laterbox-web` (`http://localhost:3000`).

## Vercel Deployment

1. Create a separate Vercel project pointing at the same repository.
2. Set **Root Directory** to `laterbox-web/laterbox-dashboard`.
3. Assign `app.laterbox.dev` as the project domain.
4. Configure the environment variables listed in `.env.example`.
