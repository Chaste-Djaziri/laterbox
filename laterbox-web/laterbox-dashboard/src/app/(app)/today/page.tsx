// laterbox-web/src/app/(app)/today/page.tsx
'use client';

import { useEffect, useMemo, useState } from 'react';
import { Clock3 } from 'lucide-react';
import { DashboardView } from '@/components/inbox/DashboardView';
import { useItems } from '@/lib/store/ItemContext';
import { recentInboxArrivals } from '@/lib/utils/schedule';

export default function TodayPage() {
  const { items, loading } = useItems();
  const [clock, setClock] = useState(() => new Date());

  useEffect(() => {
    const refresh = () => setClock(new Date());
    const interval = window.setInterval(refresh, 60_000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  const arrivals = useMemo(() => recentInboxArrivals(items, clock), [items, clock]);

  return (
    <DashboardView
      title="Today"
      items={arrivals}
      loading={loading}
      sortByInboxArrival
      topBanner={
        <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-[color-mix(in_srgb,var(--accent)_42%,transparent)] bg-[color-mix(in_srgb,var(--accent)_14%,var(--card))] px-4 py-3 text-[var(--foreground)]">
          <div className="flex items-center gap-2.5">
            <Clock3 className="h-4 w-4 shrink-0 text-[color-mix(in_srgb,var(--accent)_52%,var(--foreground)_48%)]" aria-hidden="true" />
            <p className="text-xs leading-5 sm:text-sm">
              <strong className="font-extrabold">Last 24 hours.</strong>{' '}
              <span className="text-[var(--muted)]">Items that arrived in your Inbox, including scheduled returns.</span>
            </p>
          </div>
          {!loading && (
            <span className="rounded-full bg-[var(--accent)] px-3 py-1 text-xs font-extrabold tabular-nums text-[var(--accent-foreground)]">
              {arrivals.length} {arrivals.length === 1 ? 'arrival' : 'arrivals'}
            </span>
          )}
        </div>
      }
    />
  );
}
