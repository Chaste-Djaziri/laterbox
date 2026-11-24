// laterbox-web/src/app/api/download/[filename]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { androidDownloadPaused, fetchPublicReleases, publicAssetUrl, validDownloadFilename } from '@/lib/security/public-releases';

const STATIC_EXTENSIONS: Record<string, string> = {
  'laterbox-chrome-extension.zip': 'laterbox-chrome-extension.zip',
  'chrome-extension.zip': 'laterbox-chrome-extension.zip',
  'laterbox-chrome.zip': 'laterbox-chrome-extension.zip',
  'laterbox-firefox-extension.zip': 'laterbox-firefox-extension.zip',
  'firefox-extension.zip': 'laterbox-firefox-extension.zip',
  'laterbox-firefox.zip': 'laterbox-firefox-extension.zip',
  'laterbox-safari-extension.zip': 'laterbox-safari-extension.zip',
  'safari-extension.zip': 'laterbox-safari-extension.zip',
  'laterbox-safari.zip': 'laterbox-safari-extension.zip',
};

const paused = () => new NextResponse('Android is coming soon.', { status: 410, headers: { 'Cache-Control': 'no-store' } });
export async function GET(request: NextRequest, context: { params: Promise<{ filename: string }> }) {
  const { filename } = await context.params;
  if (!validDownloadFilename(filename)) return new NextResponse('Invalid filename.', { status: 400 });
  if (androidDownloadPaused(filename)) return paused();
  const idParam = request.nextUrl.searchParams.get('assetId');
  const id = idParam === null ? null : Number(idParam);
  if (id !== null && (!/^\d+$/.test(idParam!) || !Number.isSafeInteger(id) || id <= 0)) {
    return new NextResponse('Invalid asset ID.', { status: 400 });
  }
  if (id === null && Object.hasOwn(STATIC_EXTENSIONS, filename.toLowerCase())) {
    // Relative redirect: do not fetch a caller-controlled origin or path.
    return new NextResponse(null, { status: 302, headers: {
      Location: '/downloads/' + STATIC_EXTENSIONS[filename.toLowerCase()],
      'Cache-Control': 'public, max-age=120',
    } });
  }
  try {
    const releases = await fetchPublicReleases();
    for (const release of releases) {
      const asset = release.assets.find(a => id !== null ? a.id === id : a.name === filename);
      if (!asset) continue;
      // Enforce restrictions against the real asset metadata, not caller input.
      if (androidDownloadPaused(asset.name)) return paused();
      if (asset.name !== filename) return new NextResponse('Asset not found.', { status: 404 });
      return NextResponse.redirect(publicAssetUrl(release, asset), {
        status: 302, headers: { 'Cache-Control': 'public, max-age=120', 'Referrer-Policy': 'no-referrer' },
      });
    }
    return new NextResponse('File not found.', { status: 404 });
  } catch {
    return new NextResponse('Downloads are temporarily unavailable.', { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
