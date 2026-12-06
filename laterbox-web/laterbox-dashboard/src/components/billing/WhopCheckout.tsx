// laterbox-web/src/components/billing/WhopCheckout.tsx
'use client';

import { Checkout, CheckoutElement, WhopElements } from '@whop/elements-react';
import { loadWhop, type AccentColor } from '@whop/elements';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, Loader2, RefreshCcw } from 'lucide-react';
import { getAccessToken } from '@/lib/auth/tokens';
import { type WhopPlanKey, WHOP_STORAGE_PLANS, planFamilySlug } from '@/lib/billing/storage-plans';

function hexToWhopAccent(hex: string): AccentColor {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return 'blue';
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d < 0.08) return 'gray';
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;

  if (h < 15 || h >= 345) return 'red';
  if (h < 38) return 'orange';
  if (h < 58) return 'amber';
  if (h < 95) return 'lime';
  if (h < 150) return 'green';
  if (h < 185) return 'teal';
  if (h < 215) return 'sky';
  if (h < 250) return 'blue';
  if (h < 285) return 'violet';
  if (h < 315) return 'purple';
  return 'pink';
}

function readWhopTheme(): { mode: 'light' | 'dark'; accentColor: AccentColor } {
  if (typeof document === 'undefined') return { mode: 'light', accentColor: 'blue' };
  const mode = document.documentElement.dataset.laterboxTheme === 'dark' ? 'dark' : 'light';
  const accentHex = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
  return { mode, accentColor: hexToWhopAccent(accentHex) };
}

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
  const [whopTheme, setWhopTheme] = useState<{ mode: 'light' | 'dark'; accentColor: AccentColor }>(() =>
    readWhopTheme(),
  );

  useEffect(() => {
    const sync = () => setWhopTheme(readWhopTheme());
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-laterbox-theme', 'style'],
    });
    return () => observer.disconnect();
  }, []);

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
    <div role="status" aria-live="polite" className="flex min-h-72 flex-col items-center justify-center py-12 text-center">
      <Loader2 size={28} className="animate-spin text-[var(--foreground)]" />
      <p className="mt-4 text-sm font-bold text-[var(--foreground)]">Preparing secure checkout</p>
      <p className="mt-1.5 text-xs text-[var(--muted)]">Connecting to Whop…</p>
    </div>
  );

  if (stage.kind === 'active') return (
    <div className="py-10 text-center" role="status">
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
    <div className="py-10 text-center" role="status" aria-live="polite">
      <Loader2 size={28} className="mx-auto animate-spin text-[var(--foreground)]" />
      <h2 className="mt-4 text-lg font-black text-[var(--foreground)]">Verifying your subscription</h2>
      <p className="mt-2 text-sm leading-6 text-[var(--muted)]">Whop is confirming your purchase. Storage unlocks automatically once verified.</p>
      <a href="/plans" className="mt-5 inline-block text-xs font-bold text-[var(--foreground)] underline underline-offset-2">
        View subscription status
      </a>
    </div>
  );

  if (stage.kind === 'error') return (
    <div className="py-8 text-center" role="alert">
      <AlertCircle size={26} className="mx-auto text-amber-600 dark:text-amber-400" />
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
  const appearance = {
    theme: {
      appearance: whopTheme.mode,
      accentColor: whopTheme.accentColor,
      grayColor: (whopTheme.mode === 'dark' ? 'slate' : 'sand') as 'slate' | 'sand',
    },
  };

  return (
    <div>
      {stage.trialApplied && (
        <div className="mb-5 border-l-2 border-[var(--accent)] pl-3.5 py-0.5">
          <p className="text-xs font-black text-[var(--foreground)]">Referral trial applied · 30 days free</p>
          <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
            First charge date and renewal rate appear below. Trial uploads are limited to 10 GB; full storage unlocks when paid billing starts.
          </p>
        </div>
      )}
      <WhopElements
        key={`${whopTheme.mode}:${whopTheme.accentColor}`}
        elements={elements}
        environment={stage.environment ?? 'sandbox'}
        appearance={appearance}
      >
        <Checkout
          checkoutConfiguration={stage.checkoutId!}
          returnUrl={returnUrl}
          appearance={appearance}
          onComplete={(completed) => {
            if (completed.result === 'payment') setStage({ kind: 'pending' });
          }}
          fallback={
            <div role="status" className="py-12 text-center text-sm text-[var(--muted)]">
              <Loader2 size={16} className="mr-2 inline animate-spin" /> Loading payment methods…
            </div>
          }
        >
          <CheckoutElement buyerEmail={buyerEmail} />
        </Checkout>
      </WhopElements>
    </div>
  );
}
