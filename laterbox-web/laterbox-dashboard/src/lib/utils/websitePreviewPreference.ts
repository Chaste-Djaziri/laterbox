// laterbox-web/src/lib/utils/websitePreviewPreference.ts
'use client';

import { useSyncExternalStore } from 'react';

const KEY = 'laterbox.showLinkPreviews';
const EVENT = 'laterbox:website-preview-preference';

export function showWebsitePreviews(): boolean {
  if (typeof window === 'undefined') return true;
  try { return window.localStorage.getItem(KEY) !== 'false'; }
  catch { return true; }
}

export function setShowWebsitePreviews(enabled: boolean): void {
  try { window.localStorage.setItem(KEY, String(enabled)); } catch { /* private browsing */ }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(listener: () => void): () => void {
  window.addEventListener(EVENT, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(EVENT, listener);
    window.removeEventListener('storage', listener);
  };
}

export function useWebsitePreviewsEnabled(): boolean {
  return useSyncExternalStore(subscribe, showWebsitePreviews, () => true);
}
