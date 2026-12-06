// laterbox-web/src/lib/utils/appearancePreference.ts
export type AppearanceMode = 'system' | 'light' | 'dark';
export const APPEARANCE_KEY = 'laterbox.appearance.mode';
export const APPEARANCE_EVENT = 'laterbox-appearance-changed';

export function readAppearanceMode(): AppearanceMode {
  if (typeof window === 'undefined') return 'system';
  const value = window.localStorage.getItem(APPEARANCE_KEY);
  return value === 'light' || value === 'dark' ? value : 'system';
}

export function applyAppearance(mode: AppearanceMode): void {
  if (typeof document === 'undefined') return;
  const dark = mode === 'dark' ||
    (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.laterboxTheme = dark ? 'dark' : 'light';
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
}

export function setAppearanceMode(mode: AppearanceMode): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(APPEARANCE_KEY, mode);
  applyAppearance(mode);
  window.dispatchEvent(new Event(APPEARANCE_EVENT));
}
