// laterbox-web/src/app/api/releases/route.ts
import { NextResponse } from 'next/server';
import { androidDownloadPaused, fetchPublicReleases, RELEASE_REPO } from '@/lib/security/public-releases';

export async function GET() {
  try {
    const releases = await fetchPublicReleases();
    return NextResponse.json(releases.map(release => ({
      id: release.id,
      tag_name: release.tag_name,
      name: release.name || release.tag_name,
      body: release.body || '',
      html_url: `https://github.com/${RELEASE_REPO}/releases/tag/${encodeURIComponent(release.tag_name)}`,
      published_at: release.published_at,
      assets: release.assets.filter(asset => !androidDownloadPaused(asset.name)).map(asset => ({
        name: asset.name,
        size: asset.size,
        browser_download_url: `/api/download/${encodeURIComponent(asset.name)}?assetId=${asset.id}`,
      })),
    })), { headers: { 'Cache-Control': 'public, max-age=120, s-maxage=120' } });
  } catch {
    return NextResponse.json([], { status: 200, headers: { 'Cache-Control': 'public, max-age=60, s-maxage=60' } });
  }
}
