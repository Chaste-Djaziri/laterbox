// laterbox-web/laterbox-dashboard/src/app/checkout/page.tsx
'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Check,
  Cloud,
  HardDrive,
  LockKeyhole,
  RefreshCcw,
  Tag,
  Zap,
} from 'lucide-react';
import { getAccessToken } from '@/lib/auth/tokens';
import { WhopCheckout } from '@/components/billing/WhopCheckout';
import { useWhopPrices } from '@/lib/billing/use-whop-prices';
import { formatWhopPrice, yearlySavings } from '@/lib/billing/whop-prices';
import {
  WHOP_STORAGE_PLANS,
  parseWhopPlan,
  planFamilySlug,
  type WhopPlanKey,
} from '@/lib/billing/storage-plans';
import { useAuth } from '@/lib/store/AuthContext';
import { useBilling } from '@/lib/store/BillingContext';
import {
  APPEARANCE_EVENT,
  applyAppearance,
  readAppearanceMode,
} from '@/lib/utils/appearancePreference';

type CheckoutStep = 1 | 2;

function CheckoutContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { user } = useAuth();
  const { entitlement } = useBilling();
  const { prices, loading, error: priceError, retry } = useWhopPrices();

  const interval: 'month' | 'year' = params.get('interval') === 'year' ? 'year' : 'month';
  const selectedSlug = params.get('plan') || 'plus';
  const planKey = (parseWhopPlan(`${selectedSlug}_${interval}`) ?? `plus_${interval}`) as WhopPlanKey;
  const plan = WHOP_STORAGE_PLANS[planKey];
  const storage = planFamilySlug(planKey);
  const quote = prices?.[planKey];
  const active = Boolean(entitlement.provider && entitlement.status !== 'free');

  const returnStatus = params.getAll('status').at(-1);
  const hasReturnStatus =
    returnStatus === 'succeeded' ||
    returnStatus === 'processing' ||
    returnStatus === 'failed' ||
    returnStatus === 'canceled';
  const initialStep: CheckoutStep =
    params.get('step') === 'payment' || hasReturnStatus ? 2 : 1;

  const [step, setStep] = useState<CheckoutStep>(initialStep);
  const [referralOpen, setReferralOpen] = useState(false);
  const [referralInput, setReferralInput] = useState('');
  const [appliedReferral, setAppliedReferral] = useState<{ code: string; plan: WhopPlanKey } | null>(null);
  const [referralMessage, setReferralMessage] = useState('');
  const [checkingReferral, setCheckingReferral] = useState(false);

  // Sync LaterBox appearance mode (light / dark / system) since /checkout sits outside AppShell.
  useEffect(() => {
    const refresh = () => applyAppearance(readAppearanceMode());
    refresh();
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    media.addEventListener('change', refresh);
    window.addEventListener(APPEARANCE_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      media.removeEventListener('change', refresh);
      window.removeEventListener(APPEARANCE_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  // Keep step synced if URL explicitly requests payment or returns from Whop.
  useEffect(() => {
    if (params.get('step') === 'payment' || hasReturnStatus) {
      setStep(2);
    } else if (params.get('step') === 'plan') {
      setStep(1);
    }
  }, [params, hasReturnStatus]);

  const updateSelection = (nextPlan: string, nextInterval: 'month' | 'year', nextStep: CheckoutStep = step) => {
    const stepQuery = nextStep === 2 ? '&step=payment' : '';
    router.replace(`/checkout?plan=${encodeURIComponent(nextPlan)}&interval=${nextInterval}${stepQuery}`, {
      scroll: false,
    });
  };

  const goToStep = (nextStep: CheckoutStep) => {
    setStep(nextStep);
    updateSelection(storage, interval, nextStep);
  };

  const validateReferral = async () => {
    setCheckingReferral(true);
    setReferralMessage('');
    setAppliedReferral(null);
    try {
      const token = await getAccessToken();
      if (!token) throw new Error('Sign in to apply a referral code.');
      const response = await fetch('/api/earn/validate', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ code: referralInput, plan: planKey }),
      });
      const body = (await response.json()) as {
        valid?: boolean;
        code?: string;
        error?: string;
      };
      if (!response.ok || !body.valid || !body.code) {
        throw new Error(body.error || 'This code is not available.');
      }
      setAppliedReferral({ code: body.code, plan: planKey });
      setReferralMessage('30-day free trial applied in Whop checkout.');
    } catch (error) {
      setReferralMessage(error instanceof Error ? error.message : 'Referral verification failed.');
    } finally {
      setCheckingReferral(false);
    }
  };

  const savings = yearlySavings(
    prices?.[`${storage}_month` as WhopPlanKey],
    prices?.[`${storage}_year` as WhopPlanKey],
  );
  const nextUrl = `/checkout?plan=${storage}&interval=${interval}&step=payment`;
  const variantOptions = (Object.keys(WHOP_STORAGE_PLANS) as WhopPlanKey[])
    .filter((key) => key.endsWith('_month'))
    .map((key) => ({
      slug: planFamilySlug(key),
      label: WHOP_STORAGE_PLANS[key].label,
      quota: WHOP_STORAGE_PLANS[key].quotaLabel,
    }));

  const priceDisplay = loading
    ? 'Loading…'
    : quote
      ? formatWhopPrice(quote.renewalPrice, quote.currency)
      : 'See Whop checkout';

  return (
    <main className="laterbox-app laterbox-grain-canvas min-h-screen px-4 pb-16 pt-6 text-[var(--foreground)] sm:px-6 sm:pt-10">
      <div className="mx-auto max-w-xl">
        {/* Top bar */}
        <nav className="flex items-center justify-between gap-3" aria-label="Checkout navigation">
          {step === 2 ? (
            <button
              type="button"
              onClick={() => goToStep(1)}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--card)] px-3.5 py-2 text-xs font-bold text-[var(--muted)] transition-colors hover:text-[var(--foreground)] cursor-pointer"
            >
              <ArrowLeft size={14} /> Change plan
            </button>
          ) : (
            <Link
              href="/plans"
              className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--card)] px-3.5 py-2 text-xs font-bold text-[var(--muted)] transition-colors hover:text-[var(--foreground)]"
            >
              <ArrowLeft size={14} /> Back to plans
            </Link>
          )}
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">
            <LockKeyhole size={13} /> Secure checkout
          </span>
        </nav>

        {/* Step Indicator */}
        <ol className="mt-7 flex items-center gap-3" aria-label="Checkout steps">
          <li className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => goToStep(1)}
              className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer"
            >
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-black transition-colors ${
                  step === 1
                    ? 'bg-[var(--accent)] text-[var(--accent-foreground)]'
                    : 'bg-[var(--accent)] text-[var(--accent-foreground)]'
                }`}
              >
                {step === 2 ? <Check size={13} strokeWidth={3} /> : '1'}
              </span>
              <span className={step === 1 ? 'text-[var(--foreground)]' : 'text-[var(--muted)]'}>
                Storage
              </span>
            </button>
          </li>
          <li
            aria-hidden="true"
            className={`h-0.5 flex-1 rounded-full transition-colors ${
              step === 2 ? 'bg-[var(--accent)]' : 'bg-[var(--border)]'
            }`}
          />
          <li className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => goToStep(2)}
              className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer"
            >
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-black transition-colors ${
                  step === 2
                    ? 'bg-[var(--accent)] text-[var(--accent-foreground)]'
                    : 'border border-[var(--border)] bg-[var(--card)] text-[var(--muted)]'
                }`}
              >
                2
              </span>
              <span className={step === 2 ? 'text-[var(--foreground)]' : 'text-[var(--muted)]'}>
                Payment
              </span>
            </button>
          </li>
        </ol>

        {/* STEP 1: Choose Storage & Billing Cycle */}
        {step === 1 ? (
          <section className="mt-6 rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 shadow-sm sm:p-8">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent)] text-[var(--accent-foreground)]">
                {plan.storage === 'vault' ? <HardDrive size={22} /> : <Cloud size={22} />}
              </div>
              <div>
                <h1 className="text-xl font-black tracking-tight text-[var(--foreground)] sm:text-2xl">
                  Choose your storage
                </h1>
                <p className="mt-0.5 text-xs text-[var(--muted)]">
                  Pick your capacity and billing cycle, then continue to payment.
                </p>
              </div>
            </div>

            {/* Billing Cycle Toggle */}
            <div className="mt-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">
                Billing cycle
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-2xl border border-[var(--border)] bg-[var(--subtle)] p-1.5">
                {(['month', 'year'] as const).map((value) => {
                  const isSelected = interval === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => updateSelection(storage, value, 1)}
                      aria-pressed={isSelected}
                      className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--accent)] text-[var(--accent-foreground)] shadow-2xs'
                          : 'text-[var(--muted)] hover:text-[var(--foreground)]'
                      }`}
                    >
                      <span>{value === 'month' ? 'Monthly' : 'Yearly'}</span>
                      {value === 'year' && savings != null && savings > 0 && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                            isSelected
                              ? 'bg-black/15 text-current'
                              : 'bg-[var(--accent)] text-[var(--accent-foreground)]'
                          }`}
                        >
                          Save {savings}%
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Storage Plan Grid */}
            <div className="mt-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">
                Storage size
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                {variantOptions.map((tier) => {
                  const isSelected = storage === tier.slug;
                  return (
                    <button
                      key={tier.slug}
                      type="button"
                      onClick={() => updateSelection(tier.slug, interval, 1)}
                      aria-pressed={isSelected}
                      className={`flex items-center justify-between rounded-2xl border px-3.5 py-3 text-left text-xs font-bold transition-all cursor-pointer ${
                        isSelected
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)] shadow-2xs'
                          : 'border-[var(--border)] bg-[var(--subtle)] text-[var(--foreground)] hover:border-[var(--accent)]/60'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        {tier.slug.startsWith('plus') ? (
                          <Zap size={14} className="shrink-0" />
                        ) : (
                          <HardDrive size={14} className="shrink-0" />
                        )}
                        <span className="truncate">{tier.label}</span>
                      </span>
                      <span className={`shrink-0 font-black ${isSelected ? '' : 'text-[var(--muted)]'}`}>
                        {tier.quota}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Price Summary */}
            <div className="mt-6 border-t border-[var(--border)] pt-5">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-[var(--foreground)]">
                    LaterBox {plan.label} · {plan.quotaLabel}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--muted)]">
                    Taxes &amp; local currency calculated by Whop
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-2xl font-black tracking-tight text-[var(--foreground)]">
                    {priceDisplay}
                  </span>
                  {quote && (
                    <span className="ml-1 text-xs font-semibold text-[var(--muted)]">
                      / {interval === 'month' ? 'mo' : 'yr'}
                    </span>
                  )}
                </div>
              </div>

              {priceError && (
                <div role="status" className="mt-3 flex items-center gap-2 text-xs text-amber-700 dark:text-amber-300">
                  Live price unavailable.
                  <button
                    type="button"
                    onClick={retry}
                    className="inline-flex items-center gap-1 font-bold underline cursor-pointer"
                  >
                    <RefreshCcw size={12} /> Retry
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => goToStep(2)}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] px-5 py-3.5 text-sm font-bold text-[var(--accent-foreground)] shadow-xs transition-all hover:brightness-95 cursor-pointer"
              >
                <span>Continue to payment</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </section>
        ) : (
          /* STEP 2: Payment Only */
          <section className="mt-6 rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 shadow-sm sm:p-8">
            {/* Compact selected plan summary */}
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--subtle)] px-4 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)]">
                  {plan.storage === 'vault' ? <HardDrive size={17} /> : <Cloud size={17} />}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-black text-[var(--foreground)]">
                    LaterBox {plan.label} · {plan.quotaLabel}
                  </p>
                  <p className="text-xs text-[var(--muted)]">
                    {priceDisplay}
                    {quote ? ` / ${interval === 'month' ? 'month' : 'year'}` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => goToStep(1)}
                className="shrink-0 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 py-1.5 text-xs font-bold text-[var(--foreground)] transition-colors hover:border-[var(--accent)] cursor-pointer"
              >
                Change
              </button>
            </div>

            <div className="mt-6">
              {!user ? (
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--subtle)] p-6 text-center">
                  <h2 className="text-base font-black text-[var(--foreground)]">Sign in to complete checkout</h2>
                  <p className="mt-1.5 text-xs leading-5 text-[var(--muted)]">
                    Link your purchase to your LaterBox account so your storage unlocks across devices.
                  </p>
                  <Link
                    href={`/login?next=${encodeURIComponent(nextUrl)}`}
                    className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-3 text-xs font-bold text-[var(--accent-foreground)] transition-all hover:brightness-95"
                  >
                    Sign in to continue <ArrowRight size={15} />
                  </Link>
                </div>
              ) : active ? (
                <div className="rounded-2xl border border-[var(--accent)] bg-[var(--subtle)] p-6">
                  <h2 className="flex items-center gap-2 text-base font-black text-[var(--foreground)]">
                    <BadgeCheck size={18} /> You&apos;re already subscribed
                  </h2>
                  <p className="mt-2 text-xs leading-5 text-[var(--muted)]">
                    Manage your existing {entitlement.provider} plan before upgrading to avoid duplicate charges.
                  </p>
                  <Link
                    href="/plans"
                    className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-xs font-bold text-[var(--accent-foreground)] transition-all hover:brightness-95"
                  >
                    View your subscription <ArrowRight size={14} />
                  </Link>
                </div>
              ) : (
                <div className="space-y-5">
                  {/* Optional collapsible referral code */}
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--subtle)] px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setReferralOpen((open) => !open)}
                      className="flex w-full items-center justify-between gap-2 text-xs font-bold text-[var(--foreground)] cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Tag size={14} className="text-[var(--muted)]" />
                        <span>
                          {appliedReferral?.plan === planKey
                            ? `Referral applied: ${appliedReferral.code}`
                            : 'Have a referral code?'}
                        </span>
                      </span>
                      <span className="text-[11px] font-semibold text-[var(--muted)]">
                        {referralOpen ? 'Hide' : 'Add'}
                      </span>
                    </button>

                    {referralOpen && (
                      <div className="mt-3 space-y-2 border-t border-[var(--border)] pt-3">
                        <div className="flex gap-2">
                          <input
                            aria-label="Referral code"
                            value={referralInput}
                            onChange={(e) => {
                              setReferralInput(e.target.value.toLowerCase());
                              setAppliedReferral(null);
                              setReferralMessage('');
                            }}
                            maxLength={32}
                            placeholder="Enter referral code"
                            className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--field)] px-3.5 py-2 font-mono text-xs text-[var(--foreground)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => void validateReferral()}
                            disabled={checkingReferral || !referralInput.trim()}
                            className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-bold text-[var(--accent-foreground)] transition-all hover:brightness-95 disabled:opacity-40 cursor-pointer"
                          >
                            {checkingReferral ? 'Checking…' : 'Apply'}
                          </button>
                        </div>
                        {referralMessage && (
                          <p role="status" className="text-xs font-medium text-[var(--muted)]">
                            {referralMessage}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Whop Embedded Payment Form */}
                  <WhopCheckout
                    key={`${planKey}:${appliedReferral?.plan === planKey ? appliedReferral.code : ''}`}
                    planKey={planKey}
                    buyerEmail={user.email ?? ''}
                    referralCode={appliedReferral?.plan === planKey ? appliedReferral.code : undefined}
                  />
                </div>
              )}
            </div>
          </section>
        )}

        {/* Compact Footer */}
        <p className="mt-6 text-center text-[11px] leading-5 text-[var(--muted)]">
          Cancel anytime ·{' '}
          <Link className="underline underline-offset-2 hover:text-[var(--foreground)]" href="/terms">
            Terms
          </Link>{' '}
          ·{' '}
          <Link className="underline underline-offset-2 hover:text-[var(--foreground)]" href="/refund">
            Refund policy
          </Link>
        </p>
      </div>
    </main>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <main className="laterbox-app min-h-screen bg-[var(--background)] px-6 py-16 text-center text-sm text-[var(--muted)]">
          Preparing secure checkout…
        </main>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}
