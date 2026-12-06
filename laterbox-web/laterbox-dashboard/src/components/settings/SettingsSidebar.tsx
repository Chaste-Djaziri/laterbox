// laterbox-web/laterbox-dashboard/src/components/settings/SettingsSidebar.tsx
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bell, CalendarClock, ChevronLeft, ChevronRight, Cloud, Crown, DatabaseBackup,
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
  const scrollRef = useRef<HTMLDivElement>(null);
  const activeTabRef = useRef<HTMLAnchorElement>(null);
  const [scrollCue, setScrollCue] = useState({ canScrollLeft: false, canScrollRight: false });

  const updateScrollCue = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const canScrollLeft = el.scrollLeft > 4;
    const canScrollRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setScrollCue(prev =>
      prev.canScrollLeft === canScrollLeft && prev.canScrollRight === canScrollRight
        ? prev
        : { canScrollLeft, canScrollRight }
    );
  }, []);

  useEffect(() => {
    setTitle('Settings');
  }, [setTitle]);

  useEffect(() => {
    activeTabRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    const timer = window.setTimeout(updateScrollCue, 260);
    return () => window.clearTimeout(timer);
  }, [pathname, updateScrollCue]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const frame = window.requestAnimationFrame(updateScrollCue);
    el.addEventListener('scroll', updateScrollCue, { passive: true });
    window.addEventListener('resize', updateScrollCue);
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateScrollCue) : null;
    observer?.observe(el);
    return () => {
      window.cancelAnimationFrame(frame);
      el.removeEventListener('scroll', updateScrollCue);
      window.removeEventListener('resize', updateScrollCue);
      observer?.disconnect();
    };
  }, [updateScrollCue]);

  const scrollTabs = (direction: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    const step = Math.max(220, Math.round(el.clientWidth * 0.55));
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  const tabMask = scrollCue.canScrollLeft && scrollCue.canScrollRight
    ? 'linear-gradient(to right, transparent 0%, black 44px, black calc(100% - 44px), transparent 100%)'
    : scrollCue.canScrollRight
      ? 'linear-gradient(to right, black 0%, black calc(100% - 44px), transparent 100%)'
      : scrollCue.canScrollLeft
        ? 'linear-gradient(to right, transparent 0%, black 44px, black 100%)'
        : undefined;

  return (
    <nav
      aria-label="Settings sections"
      className="relative shrink-0 w-full rounded-2xl border border-[var(--border)] bg-[var(--card)] p-1.5 shadow-2xs"
    >
      <button
        type="button"
        onClick={() => scrollTabs(-1)}
        aria-label="Scroll settings tabs left"
        aria-hidden={!scrollCue.canScrollLeft}
        tabIndex={scrollCue.canScrollLeft ? 0 : -1}
        className={`laterbox-sidebar-scroll-btn absolute left-1.5 top-1/2 z-10 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
          scrollCue.canScrollLeft
            ? 'opacity-100 cursor-pointer'
            : 'pointer-events-none opacity-0'
        }`}
      >
        <ChevronLeft className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
      </button>

      <div
        ref={scrollRef}
        style={tabMask ? { maskImage: tabMask, WebkitMaskImage: tabMask } : undefined}
        className="flex items-center gap-1 overflow-x-auto scrollbar-none"
      >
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

      <button
        type="button"
        onClick={() => scrollTabs(1)}
        aria-label="Scroll settings tabs right"
        aria-hidden={!scrollCue.canScrollRight}
        tabIndex={scrollCue.canScrollRight ? 0 : -1}
        className={`laterbox-sidebar-scroll-btn absolute right-1.5 top-1/2 z-10 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
          scrollCue.canScrollRight
            ? 'opacity-100 cursor-pointer'
            : 'pointer-events-none opacity-0'
        }`}
      >
        <ChevronRight className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
      </button>
    </nav>
  );
}
