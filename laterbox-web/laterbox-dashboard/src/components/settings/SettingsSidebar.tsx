// laterbox-web/laterbox-dashboard/src/components/settings/SettingsSidebar.tsx
'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bell, CalendarClock, Cloud, Crown, DatabaseBackup,
  Puzzle, RefreshCw, ShieldCheck, UserRound, type LucideIcon,
} from 'lucide-react';
import { useDashboard } from '@/lib/store/DashboardContext';
import { SETTINGS_SECTIONS } from '@/lib/utils/settingsNavigation';

const sectionIcons: Record<string, LucideIcon> = {
  account: UserRound,
  preferences: CalendarClock,
  notifications: Bell,
  sync: Cloud,
  backup: DatabaseBackup,
  apps: Puzzle,
  billing: Crown,
  updates: RefreshCw,
  legal: ShieldCheck,
};

export function SettingsSidebar() {
  const pathname = usePathname();
  const { setTitle } = useDashboard();
  const activeTabRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    setTitle('Settings');
  }, [setTitle]);

  useEffect(() => {
    activeTabRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }, [pathname]);

  return (
    <nav
      aria-label="Settings sections"
      className="shrink-0 w-full rounded-2xl border border-[var(--border)] bg-[var(--card)] p-1.5 shadow-2xs"
    >
      <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
        {SETTINGS_SECTIONS.map(section => {
          const href = `/settings/${section.id}`;
          const active = pathname === href || pathname.startsWith(href + '/');
          const Icon = sectionIcons[section.id];
          return (
            <Link
              key={section.id}
              ref={active ? activeTabRef : undefined}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={`group flex min-h-9 shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-xs transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                active
                  ? 'border-[var(--accent)] bg-[var(--accent)] font-bold text-[var(--accent-foreground)] shadow-2xs'
                  : 'border-transparent font-semibold text-[var(--muted)] hover:bg-[var(--subtle)] hover:text-[var(--foreground)]'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active
                    ? 'text-[var(--accent-foreground)]'
                    : 'text-[var(--muted)] group-hover:text-[var(--foreground)]'
                }`}
                strokeWidth={active ? 2.3 : 1.9}
                aria-hidden="true"
              />
              <span className="whitespace-nowrap">{section.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
