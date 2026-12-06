// laterbox-web/src/app/(app)/downloads/page.tsx
'use client';

import React from 'react';
import Link from 'next/link';
import { AppStoreButton } from '@/components/download/AppStoreButton';
import {
  Apple,
  ArrowRight,
  Download,
  Laptop,
  Puzzle,
  Smartphone,
  Terminal,
} from 'lucide-react';

const CHROME_STORE_URL =
  'https://chromewebstore.google.com/detail/laterbox-save-for-later/egiodciikkepjielhbnihmmchkbpeikp';

export default function InAppDownloadsPage() {
  return (
    <div className="w-full px-3 sm:px-4 lg:px-5 py-6 sm:py-8 space-y-6">
      {/* Direct Header */}
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-black text-[var(--foreground)] tracking-tight">
          Apps &amp; Extensions
        </h1>
        <p className="text-xs sm:text-sm text-[var(--muted)]">
          Install LaterBox on your devices to capture from anywhere into your library.
        </p>
      </div>

      {/* Direct Platform Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* iOS */}
        <div className="rounded-2xl bg-[var(--card)] border border-[var(--border)] p-5 flex flex-col justify-between space-y-5 shadow-2xs hover:border-[var(--accent)] transition-all">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)]">
                <Apple className="w-5 h-5" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-[var(--foreground)]">iOS &amp; iPadOS</h2>
                <p className="text-[11px] text-[var(--muted)]">App Store</p>
              </div>
            </div>
          </div>
          <div className="pt-2">
            <AppStoreButton size="default" theme="dark" />
          </div>
        </div>

        {/* Chrome Extension */}
        <div className="rounded-2xl bg-[var(--card)] border border-[var(--border)] p-5 flex flex-col justify-between space-y-5 shadow-2xs hover:border-[var(--accent)] transition-all">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)]">
                <Puzzle className="w-5 h-5" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-[var(--foreground)]">Browser Extension</h2>
                <p className="text-[11px] text-[var(--muted)]">Chromium Browsers</p>
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between pt-2">
            <a
              href={CHROME_STORE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[var(--accent)] hover:brightness-95 text-[var(--accent-foreground)] text-xs font-bold transition-all shadow-2xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Add to Chrome</span>
            </a>
            <Link
              href="/extension/connect"
              className="text-xs font-bold text-[var(--muted)] hover:text-[var(--foreground)]"
            >
              Pair
            </Link>
          </div>
        </div>

        {/* Android */}
        <div className="rounded-2xl bg-[var(--card)] border border-[var(--border)] p-5 flex flex-col justify-between space-y-5 shadow-2xs hover:border-[var(--accent)] transition-all">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--accent)_24%,var(--subtle))] text-[var(--foreground)] border border-[color-mix(in_srgb,var(--accent)_42%,transparent)]">
                <Smartphone className="w-5 h-5" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-[var(--foreground)]">Android</h2>
                <p className="text-[11px] text-[var(--muted)]">Direct APK</p>
              </div>
            </div>
          </div>
          <div className="pt-2">
            <a
              href="/api/download/laterbox.apk"
              download="LaterBox.apk"
              className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] text-xs font-bold transition-all shadow-2xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download .apk</span>
            </a>
          </div>
        </div>
      </div>

      {/* Desktop Strip */}
      <div className="rounded-2xl bg-[var(--card)] border border-[var(--border)] px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-[var(--muted)]">
        <span className="font-bold text-[var(--foreground)]">Desktop apps in progress:</span>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[var(--subtle)] border border-[var(--border)] text-[var(--foreground)] font-medium">
            <Apple className="w-3.5 h-3.5" />
            <span>macOS (Beta)</span>
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[var(--subtle)] border border-[var(--border)] text-[var(--foreground)] font-medium">
            <Laptop className="w-3.5 h-3.5" />
            <span>Windows</span>
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[var(--subtle)] border border-[var(--border)] text-[var(--foreground)] font-medium">
            <Terminal className="w-3.5 h-3.5" />
            <span>Linux</span>
          </span>
        </div>
      </div>
    </div>
  );
}
