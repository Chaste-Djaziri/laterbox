// laterbox-web/src/components/billing/StoragePricingPage.tsx
'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Cloud,
  HardDrive,
  LockKeyhole,
  RefreshCcw,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useAuth } from '@/lib/store/AuthContext';
import { useBilling } from '@/lib/store/BillingContext';
import { useWhopPrices } from '@/lib/billing/use-whop-prices';
import { formatWhopPrice, yearlySavings } from '@/lib/billing/whop-prices';
import { type WhopPlanKey } from '@/lib/billing/storage-plans';
import { hasProAccess } from '@/lib/billing/types';

const freeTier = {
  name: 'Free',
  key: 'free' as const,
  size: '500 MB',
  badge: 'Free Forever',
  description: 'Keep every link and idea together, at no cost.',
  features: [
    'Cross-device sync',
    'Unlimited links and collections',
    'Smart reminders & search',
    'Export your library anytime',
  ],
};

const plusTier = {
  name: 'Plus',
  key: 'plus' as const,
  size: '10 GB',
  badge: 'Most Popular',
  description: 'Extra room for everyday essentials and documents.',
  features: [
    'Everything in Free',
    '10 GB of secure cloud storage',
    'Upload files, images, and PDFs',
    'Full-page saves & media previews',
  ],
};

const sliderTiers = [
  {
    name: 'Plus 50',
    key: 'plus50' as const,
    size: '50 GB',
    description: 'A larger pocket for files, media, and references.',
    features: [
      'Everything in Plus',
      '50 GB of cloud storage',
      'High-resolution PDF & media storage',
      'Unlimited cross-device sync',
    ],
  },
  {
    name: 'Vault 100',
    key: 'vault' as const,
    size: '100 GB',
    description: 'Build a permanent, scalable personal knowledge vault.',
    features: [
      'Everything in Plus',
      '100 GB of cloud storage',
      'Large research documents & media',
      'High-bandwidth background sync',
    ],
  },
  {
    name: 'Vault 250',
    key: 'vault250' as const,
    size: '250 GB',
    description: 'Heavy workspace storage for study, work, and creative assets.',
    features: [
      'Everything in Plus',
      '250 GB of cloud storage',
      'Large project files and archives',
      'Priority cloud processing',
    ],
  },
  {
    name: 'Vault 500',
    key: 'vault500' as const,
    size: '500 GB',
    description: 'For serious collectors, researchers, and studio creators.',
    features: [
      'Everything in Plus',
      '500 GB of cloud storage',
      'Massive document and video libraries',
      'Uncapped file upload speeds',
    ],
  },
  {
    name: 'Vault 1 TB',
    key: 'vault1tb' as const,
    size: '1 TB',
    description: 'Bring your entire digital life and media archive.',
    features: [
      'Everything in Plus',
      '1 TB of cloud storage',
      'Complete digital archive storage',
      'Priority cross-device sync & backups',
    ],
  },
  {
    name: 'Vault 2 TB',
    key: 'vault2tb' as const,
    size: '2 TB',
    description: 'Maximum capacity for power users with massive datasets.',
    features: [
      'Everything in Plus',
      '2 TB of cloud storage',
      'Uncapped storage for life',
      'Priority support and cloud processing',
    ],
  },
] as const;

export function StoragePricingPage({ inApp = false }: { inApp?: boolean }) {
  // Whop Ads optimizes view_content against this key plan-comparison page.
  // The existing root pixel queues the event even before its external script loads.
  const trackedView = useRef(false);
  useEffect(() => {
    if (trackedView.current) return;
    const pixel = (window as Window & { whop?: { track: (name: string) => void } }).whop;
    if (typeof pixel?.track !== 'function') return;
    trackedView.current = true;
    pixel.track("view_content");
  }, []);
  const [interval, setInterval] = useState<'month' | 'year'>('year');
  const [sliderIndex, setSliderIndex] = useState<number>(1); // Default to Vault 100 GB
  const { prices, loading, error: priceError, retry } = useWhopPrices();
  const { user } = useAuth();
  const { entitlement, manage } = useBilling();
  const [manageError, setManageError] = useState<string | null>(null);
  const [openingPortal, setOpeningPortal] = useState(false);
  const active = Boolean(entitlement.provider && hasProAccess(entitlement));

  const openExistingPlan = async () => {
    if (openingPortal) return;
    setManageError(null);
    setOpeningPortal(true);
    try {
      await manage();
    } catch (err) {
      setManageError(err instanceof Error ? err.message : 'Unable to open subscription management.');
    } finally {
      setOpeningPortal(false);
    }
  };

  const plusSavings = yearlySavings(prices?.plus_month, prices?.plus_year);

  // Active slider tier
  const currentSliderTier = sliderTiers[sliderIndex] ?? sliderTiers[0];
  const sliderKey = `${currentSliderTier.key}_${interval}` as WhopPlanKey;
  const sliderQuote = prices?.[sliderKey] ?? null;
  const sliderSavings =
    interval === 'year'
      ? yearlySavings(
          prices?.[`${currentSliderTier.key}_month` as WhopPlanKey],
          prices?.[`${currentSliderTier.key}_year` as WhopPlanKey]
        )
      : null;

  // Plus tier quote
  const plusKey = `plus_${interval}` as WhopPlanKey;
  const plusQuote = prices?.[plusKey] ?? null;

  return (
    <div
      className={`w-full text-[var(--foreground)] ${
        inApp
          ? 'bg-transparent px-4 pt-6 pb-32 sm:px-8 sm:pt-8 sm:pb-40'
          : 'min-h-screen bg-[var(--background)] px-4 py-16 sm:px-8'
      }`}
    >
      <div className="mx-auto max-w-6xl">
        {/* Page Header */}
        {inApp ? (
          <header className="mb-8 text-center max-w-2xl mx-auto">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-[11px] font-black uppercase tracking-[0.14em] text-[var(--accent-foreground)] shadow-2xs">
              <Sparkles size={13} /> Storage plans
            </span>
            <h1 className="mt-4 text-3xl sm:text-4xl font-black tracking-tight text-[var(--foreground)]">
              Keep what matters. Choose your space.
            </h1>
            <p className="mt-2 text-sm text-[var(--muted)] leading-relaxed">
              Saving links is always free. Upgrade anytime for extra cloud room from 10 GB to 2 TB.
            </p>
          </header>
        ) : (
          <>
            <header className="mx-auto max-w-3xl text-center">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2 text-[11px] font-black uppercase tracking-[0.16em] text-[var(--accent-foreground)]">
                  <Sparkles size={14} /> Simple, Transparent Storage
                </span>
                <h1 className="mt-6 text-[clamp(2.5rem,5.5vw,4.5rem)] font-black leading-[1.06] tracking-[-0.055em] text-[var(--foreground)]">
                  Keep what matters.<br />
                  <span className="text-[var(--muted)]">Choose your space.</span>
                </h1>
                <p className="mx-auto mt-5 max-w-xl text-base leading-7 text-[var(--muted)] sm:text-lg font-medium">
                  Saving links is always free. Pick standard storage or slide to customize your high-capacity vault.
                </p>
              </div>
            </header>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-7 gap-y-3 text-xs font-semibold text-[var(--muted)]">
              <span className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[var(--foreground)]" /> Free cross-device sync
              </span>
              <span className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[var(--foreground)]" /> Cancel your plan anytime
              </span>
              <span className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[var(--foreground)]" /> Keep your library forever
              </span>
            </div>
          </>
        )}

        {/* Billing Cycle Toggle */}
        <div className={`${inApp ? 'mt-4' : 'mt-10'} flex flex-col items-center gap-2.5`}>
          <div
            className="inline-flex rounded-full border border-[var(--border)] bg-[var(--card)] p-1.5 shadow-xs"
            aria-label="Billing cycle"
          >
            {(['month', 'year'] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setInterval(value)}
                aria-pressed={interval === value}
                className={`rounded-full px-5 py-2.5 text-sm font-bold transition-all cursor-pointer ${
                  interval === value
                    ? 'bg-[var(--accent)] text-[var(--accent-foreground)] shadow-xs'
                    : 'text-[var(--muted)] hover:text-[var(--foreground)]'
                }`}
              >
                {value === 'month' ? 'Pay monthly' : 'Pay yearly'}
              </button>
            ))}
          </div>
          {plusSavings != null && interval === 'year' && (
            <p className="text-xs font-semibold text-[var(--muted)]">
              Save up to <span className="font-black text-[var(--foreground)]">{plusSavings}%</span> with yearly billing compared to monthly payments.
            </p>
          )}
        </div>

        {/* 3-Card Grid */}
        <div className="mt-10 grid gap-6 grid-cols-1 lg:grid-cols-3 items-stretch">
          {/* Card 1: Free Plan */}
          <section className="relative flex flex-col justify-between overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--card)] p-7 sm:p-8 shadow-xs hover:border-[var(--accent)]/60 transition-all">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--subtle)] text-[var(--foreground)]">
                  <Cloud size={22} />
                </span>
                <span className="rounded-full px-3 py-1 text-[11px] font-bold bg-[var(--subtle)] border border-[var(--border)] text-[var(--muted)]">
                  {freeTier.badge}
                </span>
              </div>

              <div>
                <h2 className="text-2xl font-black tracking-tight text-[var(--foreground)]">
                  {freeTier.name}
                </h2>
                <p className="mt-1.5 text-xs sm:text-sm text-[var(--muted)] leading-relaxed">
                  {freeTier.description}
                </p>
              </div>

              {/* Price display */}
              <div className="min-h-[78px] flex flex-col justify-end">
                <div className="text-[44px] font-black tracking-[-0.05em] text-[var(--foreground)] leading-none">
                  $0
                </div>
                <p className="mt-2 text-xs font-medium text-[var(--muted)]">
                  Free forever. No credit card required.
                </p>
              </div>

              <div className="h-px bg-[var(--border)]" />

              {/* Quota + Features */}
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs font-bold text-[var(--foreground)]">
                  <span>Storage capacity</span>
                  <span className="rounded-full bg-[var(--subtle)] border border-[var(--border)] px-2.5 py-0.5 text-[11px] font-black text-[var(--foreground)]">{freeTier.size}</span>
                </div>
                <ul className="space-y-3">
                  {freeTier.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5 text-xs text-[var(--foreground)]/85 leading-snug">
                      <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--subtle)] border border-[var(--border)] text-[var(--foreground)]">
                        <Check size={11} strokeWidth={3} />
                      </span>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-8">
              <Link
                href="/inbox"
                className="w-full flex items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-bold bg-[var(--subtle)] border border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--accent)] hover:text-[var(--accent-foreground)] hover:border-[var(--accent)] transition-colors"
              >
                <span>Continue with Free</span>
                <ArrowRight size={16} />
              </Link>
            </div>
          </section>

          {/* Card 2: Plus Plan (10 GB) */}
          <section className="relative flex flex-col justify-between overflow-hidden rounded-3xl border-2 border-[var(--accent)] bg-[var(--card)] p-7 sm:p-8 shadow-sm transition-all">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent)] text-[var(--accent-foreground)]">
                  <Zap size={22} />
                </span>
                <span className="rounded-full px-3 py-1 text-[11px] font-bold bg-[var(--accent)] text-[var(--accent-foreground)]">
                  {plusTier.badge}
                </span>
              </div>

              <div>
                <h2 className="text-2xl font-black tracking-tight text-[var(--foreground)]">
                  LaterBox {plusTier.name}
                </h2>
                <p className="mt-1.5 text-xs sm:text-sm text-[var(--muted)] leading-relaxed">
                  {plusTier.description}
                </p>
              </div>

              {/* Price display */}
              <div className="min-h-[78px] flex flex-col justify-end">
                {loading ? (
                  <div className="h-10 w-28 bg-[var(--subtle)] animate-pulse rounded-lg" />
                ) : plusQuote ? (
                  <>
                    <div className="flex items-baseline gap-1.5">
                      <strong className="text-[42px] font-black tracking-[-0.05em] text-[var(--foreground)] leading-none">
                        {formatWhopPrice(plusQuote.renewalPrice, plusQuote.currency)}
                      </strong>
                      <span className="text-xs font-semibold text-[var(--muted)]">
                        / {interval === 'month' ? 'month' : 'year'}
                      </span>
                    </div>
                    <p className="mt-2 text-xs font-medium text-[var(--muted)]">
                      Billed {interval === 'month' ? 'monthly' : 'annually'} · Cancel anytime
                    </p>
                  </>
                ) : (
                  <div className="text-base font-bold text-[var(--foreground)]">Live price at checkout</div>
                )}
              </div>

              <div className="h-px bg-[var(--border)]" />

              {/* Quota + Features */}
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs font-bold text-[var(--foreground)]">
                  <span>Storage capacity</span>
                  <span className="rounded-full bg-[var(--accent)] px-2.5 py-0.5 text-[11px] font-black text-[var(--accent-foreground)]">{plusTier.size}</span>
                </div>
                <ul className="space-y-3">
                  {plusTier.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5 text-xs text-[var(--foreground)]/85 leading-snug">
                      <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-foreground)]">
                        <Check size={11} strokeWidth={3} />
                      </span>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-8">
              {active ? (
                entitlement.provider === 'apple' ? (
                  <a
                    href="https://apps.apple.com/account/subscriptions"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-bold bg-[var(--accent)] text-[var(--accent-foreground)] hover:brightness-95 transition-all"
                  >
                    <span>Manage in App Store</span>
                    <ArrowRight size={16} />
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled={openingPortal}
                    onClick={() => void openExistingPlan()}
                    className="w-full flex items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-bold bg-[var(--accent)] text-[var(--accent-foreground)] hover:brightness-95 transition-all disabled:opacity-50 cursor-pointer"
                  >
                    <span>Manage plan</span>
                    <ArrowRight size={16} />
                  </button>
                )
              ) : (
                <Link
                  href={user ? `/checkout?plan=plus&interval=${interval}` : `/login?next=${encodeURIComponent(`/checkout?plan=plus&interval=${interval}`)}`}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-bold bg-[var(--accent)] text-[var(--accent-foreground)] hover:brightness-95 transition-all shadow-xs"
                >
                  <span>Get LaterBox Plus</span>
                  <ArrowRight size={16} />
                </Link>
              )}
            </div>
          </section>

          {/* Card 3: Dynamic Scalable Storage Card with Slider */}
          <section className="relative flex flex-col justify-between overflow-hidden rounded-3xl border border-[var(--border)] bg-[#16181a] dark:bg-[#141618] text-white p-7 sm:p-8 shadow-sm">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 text-white">
                  <HardDrive size={22} />
                </span>
                <span className="rounded-full px-3 py-1 text-[11px] font-bold bg-[var(--accent)]/15 border border-[var(--accent)]/35 text-[var(--accent)]">
                  Scalable Vault
                </span>
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-2xl font-black tracking-tight text-white">
                    {currentSliderTier.name}
                  </h2>
                  <span className="text-base font-black text-[var(--accent)]">
                    {currentSliderTier.size}
                  </span>
                </div>
                <p className="mt-1.5 text-xs sm:text-sm text-white/65 leading-relaxed">
                  {currentSliderTier.description}
                </p>
              </div>

              {/* Dynamic Interactive Slider Controls */}
              <div className="space-y-3.5 pt-1">
                <div className="flex items-center justify-between text-xs font-bold text-white/75">
                  <span>Adjust storage size:</span>
                  <span className="font-mono text-[var(--accent)]">{currentSliderTier.size}</span>
                </div>

                {/* Range Slider */}
                <div className="relative pt-1 pb-1">
                  <input
                    type="range"
                    min={0}
                    max={sliderTiers.length - 1}
                    step={1}
                    value={sliderIndex}
                    onChange={(e) => setSliderIndex(Number(e.target.value))}
                    aria-label="Storage capacity slider"
                    className="w-full h-2.5 bg-white/15 rounded-lg appearance-none cursor-pointer accent-[var(--accent)] focus:outline-none"
                  />
                </div>

                {/* Quick Step Buttons */}
                <div className="grid grid-cols-6 gap-1 text-[11px] font-bold text-center">
                  {sliderTiers.map((tier, idx) => {
                    const isSelected = idx === sliderIndex;
                    return (
                      <button
                        key={tier.key}
                        type="button"
                        onClick={() => setSliderIndex(idx)}
                        className={`py-1 rounded-md transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[var(--accent)] text-[var(--accent-foreground)] font-black scale-105 shadow-2xs'
                            : 'text-white/55 hover:text-white hover:bg-white/10'
                        }`}
                      >
                        {tier.size}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Price display for active slider selection */}
              <div className="min-h-[78px] flex flex-col justify-end pt-1">
                {loading ? (
                  <div className="h-10 w-28 bg-white/10 animate-pulse rounded-lg" />
                ) : sliderQuote ? (
                  <>
                    <div className="flex items-baseline gap-1.5">
                      <strong className="text-[42px] font-black tracking-[-0.05em] text-white leading-none">
                        {formatWhopPrice(sliderQuote.renewalPrice, sliderQuote.currency)}
                      </strong>
                      <span className="text-xs font-semibold text-white/60">
                        / {interval === 'month' ? 'month' : 'year'}
                      </span>
                      {sliderSavings != null && sliderSavings > 0 && interval === 'year' && (
                        <span className="ml-2 rounded-full px-2.5 py-0.5 text-[10px] font-black bg-[var(--accent)]/20 text-[var(--accent)] border border-[var(--accent)]/35">
                          Save {sliderSavings}%
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-xs font-medium text-white/60">
                      {sliderQuote.currency} rate via Whop · Cancel anytime
                    </p>
                  </>
                ) : (
                  <div className="text-base font-bold text-white">Live price at checkout</div>
                )}
              </div>

              <div className="h-px bg-white/12" />

              {/* Features of selected slider plan */}
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs font-bold text-white">
                  <span>Included with {currentSliderTier.name}</span>
                  <span className="text-[var(--accent)] font-black">{currentSliderTier.size}</span>
                </div>
                <ul className="space-y-3">
                  {currentSliderTier.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5 text-xs text-white/80 leading-snug">
                      <Check size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-8">
              {active ? (
                entitlement.provider === 'apple' ? (
                  <a
                    href="https://apps.apple.com/account/subscriptions"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-bold bg-[var(--accent)] text-[var(--accent-foreground)] hover:brightness-95 transition-all"
                  >
                    <span>Manage in App Store</span>
                    <ArrowRight size={16} />
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled={openingPortal}
                    onClick={() => void openExistingPlan()}
                    className="w-full flex items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-bold bg-[var(--accent)] text-[var(--accent-foreground)] hover:brightness-95 transition-all disabled:opacity-50 cursor-pointer"
                  >
                    <span>Manage plan</span>
                    <ArrowRight size={16} />
                  </button>
                )
              ) : (
                <Link
                  href={
                    user
                      ? `/checkout?plan=${currentSliderTier.key}&interval=${interval}`
                      : `/login?next=${encodeURIComponent(`/checkout?plan=${currentSliderTier.key}&interval=${interval}`)}`
                  }
                  className="w-full flex items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-bold bg-[var(--accent)] text-[var(--accent-foreground)] hover:brightness-95 transition-all shadow-xs"
                >
                  <span>Get LaterBox {currentSliderTier.name}</span>
                  <ArrowRight size={16} />
                </Link>
              )}
            </div>
          </section>
        </div>

        {/* Error States */}
        {manageError && (
          <p
            role="alert"
            className="mx-auto mt-6 max-w-xl rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-center text-xs font-semibold text-red-700 dark:text-red-300"
          >
            {manageError}
          </p>
        )}

        {priceError && (
          <div
            className="mx-auto mt-6 flex max-w-xl flex-wrap items-center justify-center gap-3 text-center text-xs text-amber-700 dark:text-amber-300"
            role="alert"
          >
            <span>Live Whop pricing could not be loaded. Payments will display their final price before confirmation.</span>
            <button
              onClick={retry}
              type="button"
              className="inline-flex items-center gap-1 font-black underline underline-offset-2 cursor-pointer"
            >
              <RefreshCcw size={13} /> Retry pricing
            </button>
          </div>
        )}

        {/* Value Pillars */}
        <section className="mt-16 grid gap-6 rounded-3xl border border-[var(--border)] bg-[var(--card)] px-7 py-8 sm:grid-cols-3 sm:px-10">
          <div className="flex gap-3.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)]">
              <ShieldCheck size={18} />
            </span>
            <div>
              <h3 className="text-sm font-bold text-[var(--foreground)]">Your data, always yours</h3>
              <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
                Cancel a paid plan without losing access to your saved links, bookmarks, and local library.
              </p>
            </div>
          </div>
          <div className="flex gap-3.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)]">
              <Cloud size={18} />
            </span>
            <div>
              <h3 className="text-sm font-bold text-[var(--foreground)]">Sync for everyone</h3>
              <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
                Free and paid accounts sync smoothly across your phone, tablet, browser, and computer.
              </p>
            </div>
          </div>
          <div className="flex gap-3.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)]">
              <LockKeyhole size={18} />
            </span>
            <div>
              <h3 className="text-sm font-bold text-[var(--foreground)]">Secure checkout</h3>
              <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
                Whop handles transactions, local currencies, taxes, and instant cancellation controls.
              </p>
            </div>
          </div>
        </section>

        <p className="mt-7 text-center text-xs leading-5 text-[var(--muted)]">
          Rates are processed via Whop in the plan currency. Taxes, conversion, and regional fees are calculated during checkout. Existing Apple subscriptions remain managed through your Apple ID.
        </p>
        <p className="mt-3 text-center text-xs text-[var(--muted)]">
          <Link className="underline hover:text-[var(--foreground)]" href="/terms">
            Terms of Service
          </Link>{' '}
          ·{' '}
          <Link className="underline hover:text-[var(--foreground)]" href="/refund">
            Refund Policy
          </Link>
        </p>
      </div>
    </div>
  );
}
