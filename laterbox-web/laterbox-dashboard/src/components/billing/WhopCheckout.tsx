// laterbox-web/src/components/billing/WhopCheckout.tsx
'use client';

import { Checkout, CheckoutElement, WhopElements } from '@whop/elements-react';
import { loadWhop } from '@whop/elements';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, Loader2, LockKeyhole, RefreshCcw, ShieldCheck } from 'lucide-react';
import { getAccessToken } from '@/lib/auth/tokens';
import { type WhopPlanKey, WHOP_STORAGE_PLANS, planFamilySlug } from '@/lib/billing/storage-plans';

type Stage = {
  kind: 'loading' | 'ready' | 'pending' | 'active' | 'error';
  checkoutId?: string;
  message?: string;
  environment?: 'sandbox' | 'production';
  trialApplied?: boolean;
};

export function WhopCheckout({ planKey, buyerEmail, referralCode }: {
  planKey: WhopPlanKey; buyerEmail: string; referralCode?: string;
}) {
  const [stage, setStage] = useState<Stage>({ kind: 'loading' });
  const elements = useMemo(() => loadWhop(), []);
  const paid = WHOP_STORAGE_PLANS[planKey];
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    // Whop appends its own "status" query parameter after off-site payment.
    // Some older LaterBox URLs already include status=processing; use the LAST status.
    const params = new URLSearchParams(window.location.search);
    const status = params.getAll('status').at(-1);
    if (attempt === 0 && (status === 'succeeded' || status === 'processing')) {
      void Promise.resolve().then(() => { if (!cancelled) setStage({ kind: 'pending', message: 'Confirming your subscription with Whop…' }); });
      return () => { cancelled = true; };
    }
    if (attempt === 0 && (status === 'failed' || status === 'canceled')) {
      void Promise.resolve().then(() => {
        if (!cancelled) setStage({ kind: 'error', message: status === 'canceled'
          ? 'Payment was canceled. Your account was not upgraded.'
          : 'Your payment did not complete. You can safely try again.' });
      });
      return () => { cancelled = true; };
    }

    const create = async () => {
      try {
        const token = await getAccessToken();
        if (!token) throw new Error('Sign in to continue.');
        const response = await fetch('/api/billing/checkout', {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
          body: JSON.stringify({ plan: planKey, ...(referralCode ? {referralCode} : {}) }),
          cache: 'no-store',
        });
        const body = await response.json() as { checkoutId?: string; error?: string; environment?: 'sandbox' | 'production'; trialApplied?: boolean };
        if (!response.ok || !body.checkoutId) throw new Error(body.error || 'Could not create checkout.');
        if (!cancelled) setStage({ kind: 'ready', checkoutId: body.checkoutId, environment: body.environment ?? 'sandbox', trialApplied: Boolean(body.trialApplied) });
      } catch (error) {
        if (!cancelled) setStage({ kind: 'error', message: error instanceof Error ? error.message : 'Checkout could not start.' });
      }
    };
    void create();
    return () => { cancelled = true; };
  }, [planKey, attempt, referralCode]);

  useEffect(() => {
    if (stage.kind !== 'pending') return;
    let cancelled = false;
    let tries = 0;
    const poll = async () => {
      if (cancelled) return;
      tries++;
      try {
        const token = await getAccessToken();
        if (!token) return;
        const res = await fetch('/api/billing/entitlement', {
          headers: { authorization: `Bearer ${token}` }, cache: 'no-store',
        });
        if (res.ok) {
          const entitlement = await res.json() as { provider?: string; storagePlanKey?: string | null };
          if (entitlement.provider === 'whop' && entitlement.storagePlanKey === planKey && !cancelled) {
            setStage({ kind: 'active' });
            return;
          }
        }
      } catch { /* Whop's webhook may still be processing. */ }
      if (!cancelled && tries < 40) window.setTimeout(poll, 1500);
    };
    void poll();
    return () => { cancelled = true; };
  }, [stage.kind, planKey]);

  const retry = () => {
    setStage({ kind: 'loading' });
    setAttempt(n => n + 1);
  };

  if (stage.kind === 'loading') return (
    <div role="status" aria-live="polite" className="flex min-h-72 flex-col items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--subtle)] p-8 text-center">
      <Loader2 size={28} className="animate-spin text-[var(--foreground)]" />
      <p className="mt-4 text-sm font-bold text-[var(--foreground)]">Preparing secure checkout</p>
      <p className="mt-1.5 text-xs text-[var(--muted)]">Connecting to Whop…</p>
    </div>
  );

  if (stage.kind === 'active') return (
    <div className="rounded-2xl border border-[var(--accent)] bg-[var(--subtle)] p-8 text-center" role="status">
      <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent)] text-[var(--accent-foreground)]">
        <CheckCircle2 size={24} />
      </span>
      <h2 className="mt-4 text-xl font-black text-[var(--foreground)]">Your storage is ready!</h2>
      <p className="mt-2 text-sm leading-6 text-[var(--muted)]">Your new plan is now active across Web, iOS, macOS, and Chrome.</p>
      <Link href="/settings" className="mt-6 inline-flex rounded-xl bg-[var(--accent)] px-5 py-3 text-sm font-bold text-[var(--accent-foreground)] hover:brightness-95 transition-all">
        Explore your storage
      </Link>
    </div>
  );

  if (stage.kind === 'pending') return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--subtle)] p-8 text-center" role="status" aria-live="polite">
      <Loader2 size={28} className="mx-auto animate-spin text-[var(--foreground)]" />
      <h2 className="mt-4 text-lg font-black text-[var(--foreground)]">Verifying your subscription</h2>
      <p className="mt-2 text-sm leading-6 text-[var(--muted)]">Whop is confirming your purchase. Storage unlocks automatically once verified.</p>
      <a href="/plans" className="mt-5 inline-block text-xs font-bold text-[var(--foreground)] underline underline-offset-2">
        View subscription status
      </a>
    </div>
  );

  if (stage.kind === 'error') return (
    <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6" role="alert">
      <AlertCircle size={24} className="text-amber-600 dark:text-amber-400" />
      <h2 className="mt-3 text-base font-black text-[var(--foreground)]">Checkout unavailable</h2>
      <p className="mt-1.5 text-sm leading-6 text-[var(--muted)]">{stage.message}</p>
      <button type="button" onClick={retry} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-xs font-bold text-[var(--accent-foreground)] hover:brightness-95 transition-all cursor-pointer">
        <RefreshCcw size={14} /> Try again
      </button>
    </div>
  );

  // The full CheckoutElement already includes Whop's native Apple Pay and Google Pay
  // express row whenever the buyer's browser, payment configuration and VERIFIED
  // payment domain support it. Do not mount ExpressCheckoutElement alongside it.
  const returnUrl = `${window.location.origin}/checkout?plan=${planFamilySlug(planKey)}&interval=${paid.interval}&step=payment`;
  return (
    <div>
      {stage.trialApplied && (
        <div className="mb-4 rounded-xl border border-[var(--accent)] bg-[var(--subtle)] px-4 py-3">
          <p className="text-xs font-black text-[var(--foreground)]">Referral trial applied · 30 days free</p>
          <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
            First charge date and renewal rate appear below. Trial uploads are limited to 10 GB; full storage unlocks when paid billing starts.
          </p>
        </div>
      )}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--foreground)]">
          <ShieldCheck size={15} className="text-[var(--muted)]" /> Pay securely with Whop
        </span>
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--muted)]">
          <LockKeyhole size={12} /> Encrypted
        </span>
      </div>
      <div className="rounded-2xl border border-[var(--border)] bg-white p-2 sm:p-3 dark:border-white/10">
        <WhopElements elements={elements} environment={stage.environment ?? 'sandbox'}>
          <Checkout
            checkoutConfiguration={stage.checkoutId!}
            returnUrl={returnUrl}
            onComplete={(completed) => {
              if (completed.result === 'payment') setStage({ kind: 'pending' });
            }}
            fallback={
              <div role="status" className="rounded-xl bg-[#fafaf8] p-8 text-center text-sm text-[#6c6b63]">
                <Loader2 size={16} className="mr-2 inline animate-spin" /> Loading payment methods…
              </div>
            }
          >
            <CheckoutElement buyerEmail={buyerEmail} />
          </Checkout>
        </WhopElements>
      </div>
      <p className="mt-4 text-center text-[11px] leading-5 text-[var(--muted)]">
        Final total and taxes are confirmed in Whop before payment.
      </p>
    </div>
  );
}
