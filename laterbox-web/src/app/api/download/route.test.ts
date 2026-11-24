// laterbox-web/src/app/api/download/route.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NextRequest } from 'next/server';
import { GET } from './[filename]/route';

test('Android public APK downloads remain paused', async () => {
  const response = await GET(
    new NextRequest('https://laterbox.dev/api/download/laterbox.apk'),
    { params: Promise.resolve({ filename: 'laterbox.apk' }) },
  );
  assert.equal(response.status, 410);
  assert.match(await response.text(), /coming soon/i);
});

test('Android bundles remain paused', async () => {
  const response = await GET(
    new NextRequest('https://laterbox.dev/api/download/laterbox-android-release.aab'),
    { params: Promise.resolve({ filename: 'laterbox-android-release.aab' }) },
  );
  assert.equal(response.status, 410);
});

test('download route validates real asset identity and never uses privileged credentials', async () => {
  const original = globalThis.fetch;
  const requests: string[] = [];
  globalThis.fetch = async (input, options) => {
    requests.push(String(input));
    assert.equal(new Headers(options?.headers).has('authorization'), false);
    return Response.json([
      { draft: true, tag_name: 'unpublished', published_at: '2026-11-24T00:00:00Z', assets: [{ id: 1, name: 'draft.zip', size: 10 }] },
      { draft: false, tag_name: 'v1.2.0', published_at: '2026-11-24T00:00:00Z', assets: [
        { id: 2, name: 'laterbox.apk', size: 10 },
        { id: 3, name: 'LaterBox.dmg', size: 10 },
        { id: 4, name: 'release-manifest.json', size: 10 },
      ] },
    ]);
  };
  try {
    const req = (filename: string, query = '') => GET(
      new NextRequest('https://laterbox.dev/api/download/' + encodeURIComponent(filename) + query),
      { params: Promise.resolve({ filename }) },
    );
    assert.equal((await req('fake.zip', '?assetId=2')).status, 410);
    assert.equal((await req('fake.zip', '?assetId=3')).status, 404);
    assert.equal((await req('draft.zip', '?assetId=1')).status, 404);
    const actual = await req('LaterBox.dmg', '?assetId=3');
    assert.equal(actual.status, 302);
    assert.equal(actual.headers.get('location'), 'https://github.com/Chaste-Djaziri/laterbox/releases/download/v1.2.0/LaterBox.dmg');
    assert.equal((await req('release-manifest.json', '?assetId=4')).status,302);
    const before = requests.length;
    assert.equal((await req('../api/health.zip')).status,400);
    assert.equal((await req('extension.zip', '?assetId=1.5')).status,400);
    const extension = await req('chrome-extension.zip');
    assert.equal(extension.status,302);
    assert.equal(extension.headers.get('location'),'/downloads/laterbox-chrome-extension.zip');
    assert.equal(requests.length,before);
    assert.ok(requests.every(url => url === 'https://api.github.com/repos/Chaste-Djaziri/laterbox/releases?per_page=30'));
  } finally { globalThis.fetch = original; }
});
