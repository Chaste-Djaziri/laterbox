// laterbox-web/src/lib/utils/accountAccentSync.ts
'use client';

import { getLegacySupabaseClient } from '@/lib/supabase/client';

const keyFor = (userId: string) => `laterbox_pending_accent_${userId}`;
export const normalizeAccent = (value: unknown): string | null =>
  typeof value === 'string' && /^#[\da-fA-F]{6}$/.test(value) ? value.toUpperCase() : null;

export function pendingAccountAccent(userId: string): string | null {
  if (typeof window === 'undefined') return null;
  return normalizeAccent(window.localStorage.getItem(keyFor(userId)));
}

export function applyAccountAccent(hex: string): void {
  document.documentElement.style.setProperty('--accent', hex);
}

export async function pushPendingAccountAccent(userId: string): Promise<void> {
  const pending = pendingAccountAccent(userId);
  if (!pending) return;
  const { data: { user }, error: identityError } = await getLegacySupabaseClient().auth.getUser();
  if (identityError || user?.id !== userId) throw identityError ?? new Error('Account changed before accent sync.');
  const { error } = await getLegacySupabaseClient().auth.updateUser({ data: { laterbox_accent_hex: pending } });
  if (error) throw error;
  // Never discard a newer selection made during this upload.
  if (pendingAccountAccent(userId) === pending) window.localStorage.removeItem(keyFor(userId));
}

export async function saveAccountAccent(userId: string, color: string): Promise<void> {
  const hex = normalizeAccent(color);
  if (!hex) throw new Error('Invalid accent color.');
  // Persist before the request so offline selections can be pushed later.
  window.localStorage.setItem(keyFor(userId), hex);
  applyAccountAccent(hex);
  await pushPendingAccountAccent(userId);
}
