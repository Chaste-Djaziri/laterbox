import path from 'node:path';
import type { NextConfig } from 'next';

// Workers Builds exposes the checked-out revision independently of GitHub Actions.
// Inject only the public commit SHA; runtime credentials remain Worker bindings.
if (!process.env.NEXT_PUBLIC_DEPLOY_COMMIT && /^[a-f0-9]{40}$/i.test(process.env.WORKERS_CI_COMMIT_SHA || '')) {
  process.env.NEXT_PUBLIC_DEPLOY_COMMIT = process.env.WORKERS_CI_COMMIT_SHA;
}

const MARKETING_ORIGIN = (process.env.NEXT_PUBLIC_MARKETING_ORIGIN || 'https://laterbox.dev').replace(/\/$/, '');
const DOCS_ORIGIN = (process.env.NEXT_PUBLIC_DOCS_ORIGIN || 'https://docs.laterbox.dev').replace(/\/$/, '');

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
  { key: 'X-Robots-Tag', value: 'noindex, follow' },
];

const nextConfig: NextConfig = {
  turbopack: {
    root: path.resolve(__dirname),
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
    ];
  },
  async redirects() {
    return [
      { source: '/home', destination: '/inbox', permanent: false },
      { source: '/download', destination: '/downloads', permanent: true },
      { source: '/apps', destination: '/downloads', permanent: true },
      { source: '/guide', destination: '/tutorial', permanent: true },
      { source: '/pricing', destination: '/plans', permanent: true },
      { source: '/docs', destination: `${DOCS_ORIGIN}/`, permanent: true },
      { source: '/docs/:path*', destination: `${DOCS_ORIGIN}/:path*`, permanent: true },
      { source: '/terms', destination: `${MARKETING_ORIGIN}/terms`, permanent: false },
      { source: '/privacy', destination: `${MARKETING_ORIGIN}/privacy`, permanent: false },
      { source: '/refund', destination: `${MARKETING_ORIGIN}/refund`, permanent: false },
      { source: '/earn-terms', destination: `${MARKETING_ORIGIN}/earn-terms`, permanent: false },
    ];
  },
};

export default nextConfig;

// Enable calling `getCloudflareContext()` in `next dev`.
// See https://opennext.js.org/cloudflare/bindings#local-access-to-bindings.
import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare';
initOpenNextCloudflareForDev();
