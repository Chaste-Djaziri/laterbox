// laterbox-web/src/lib/security/public-releases.ts
const REPO = 'Chaste-Djaziri/laterbox';
const API = `https://api.github.com/repos/${REPO}/releases?per_page=30`;
export const RELEASE_REPO = REPO;
export type PublicAsset = { id: number; name: string; size: number };
export type PublicRelease = {
  id?: number; tag_name: string; name?: string; body?: string;
  published_at: string; assets: PublicAsset[];
};

export function validDownloadFilename(name: unknown): name is string {
  return typeof name === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,199}$/.test(name) &&
    !name.includes('..') && (name === 'release-manifest.json' || /\.(dmg|pkg|ipa|aab|apk|exe|zip|gz|tgz)$/i.test(name));
}
export function androidDownloadPaused(name: string): boolean {
  return /\.(apk|aab)$/i.test(name);
}

// The release repository is public. Never use privileged credentials in a
// public endpoint; drafts and private assets must not become public via proxy.
export async function fetchPublicReleases(): Promise<PublicRelease[]> {
  const response = await fetch(API, {
    headers: { 'User-Agent': 'LaterBox-Web/1.0', Accept: 'application/vnd.github+json' },
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
    next: { revalidate: 120 },
  });
  if (!response.ok) throw new Error('Public releases unavailable');
  const data = await response.json() as unknown;
  if (!Array.isArray(data)) throw new Error('Invalid release response');
  return data.filter(r => r && r.draft === false &&
    typeof r.published_at === 'string' && Number.isFinite(Date.parse(r.published_at)) &&
    typeof r.tag_name === 'string' && r.tag_name.length > 0 && r.tag_name.length <= 200)
    .map(r => ({
      id: typeof r.id === 'number' ? r.id : undefined,
      tag_name: r.tag_name,
      name: typeof r.name === 'string' ? r.name : undefined,
      body: typeof r.body === 'string' ? r.body : undefined,
      published_at: r.published_at,
      assets: (Array.isArray(r.assets) ? r.assets : []).filter((a: any) =>
        a && Number.isSafeInteger(a.id) && a.id > 0 && validDownloadFilename(a.name) &&
        Number.isFinite(a.size) && a.size >= 0
      ).map((a: any) => ({ id: a.id, name: a.name, size: a.size })),
    }))
    .sort((a,b) => Date.parse(b.published_at) - Date.parse(a.published_at));
}

export function publicAssetUrl(release: PublicRelease, asset: PublicAsset): string {
  return `https://github.com/${REPO}/releases/download/${encodeURIComponent(release.tag_name)}/${encodeURIComponent(asset.name)}`;
}
