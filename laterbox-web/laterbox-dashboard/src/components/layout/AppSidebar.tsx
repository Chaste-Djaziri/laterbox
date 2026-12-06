// laterbox-web/src/components/layout/AppSidebar.tsx
'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type FocusEvent, type FormEvent, type MouseEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { createPortal } from 'react-dom';
import { usePathname, useRouter } from 'next/navigation';
import {
  Archive, CalendarClock, CalendarDays, Check, CheckCircle2, ChevronDown, ChevronUp, Clock, Compass,
  Crown, Download, FolderOpen, HelpCircle, Inbox, Minus, Pencil, Plus,
  Settings, Star, Trash2, X, Coins, ShieldCheck,
} from 'lucide-react';
import { useAuth } from '@/lib/store/AuthContext';
import { useItems } from '@/lib/store/ItemContext';
import { useBilling } from '@/lib/store/BillingContext';
import { presentEntitlement } from '@/lib/billing/types';
import { scheduleItems, recentInboxArrivals } from '@/lib/utils/schedule';
import { CloudSyncIndicator } from '../ui/CloudSyncIndicator';
import { StorageUsageIndicator } from './StorageUsageIndicator';

interface AppSidebarProps {
  onOpenCapture: () => void;
}

export function AppSidebar({ onOpenCapture }: AppSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, getToken } = useAuth();
  const {
    inboxItems, starredItems, savedItems, archivedItems, deletedItems, items,
    collections, createCollection, renameCollection, deleteCollection,
  } = useItems();
  const { entitlement } = useBilling();

  const [hasAdminAccess, setHasAdminAccess] = useState(false);
  const [adminUrl, setAdminUrl] = useState('/admin');
  const [isExternalAdmin, setIsExternalAdmin] = useState(false);

  const [now, setNow] = useState(() => new Date());
  const [collectionsOpen, setCollectionsOpen] = useState(false);
  const [isCreatingCollection, setIsCreatingCollection] = useState(false);
  const [newCollectionName, setNewCollectionName] = useState('');
  const [isSubmittingCollection, setIsSubmittingCollection] = useState(false);
  const [editingCollection, setEditingCollection] = useState<string | null>(null);
  const [collectionName, setCollectionName] = useState('');
  const [busyCollection, setBusyCollection] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [collectionError, setCollectionError] = useState('');
  const [tooltip, setTooltip] = useState<{ label: string; left: number; top: number } | null>(null);

  const sidebarRef = useRef<HTMLElement>(null);
  const navScrollRef = useRef<HTMLDivElement>(null);
  const collectionPanelRef = useRef<HTMLDivElement>(null);
  const collectionButtonRef = useRef<HTMLButtonElement>(null);
  const collectionInputRef = useRef<HTMLInputElement>(null);
  const [panelAnchor, setPanelAnchor] = useState({ top: 88, arrowTop: 82 });
  const [scrollCue, setScrollCue] = useState({ canScrollUp: false, canScrollDown: false });

  const updateScrollCue = useCallback(() => {
    const el = navScrollRef.current;
    if (!el) return;
    const canScrollUp = el.scrollTop > 4;
    const canScrollDown = el.scrollTop + el.clientHeight < el.scrollHeight - 4;
    setScrollCue(prev =>
      prev.canScrollUp === canScrollUp && prev.canScrollDown === canScrollDown
        ? prev
        : { canScrollUp, canScrollDown }
    );
  }, []);

  const handleScrollUp = () => {
    const el = navScrollRef.current;
    if (!el) return;
    setTooltip(null);
    const step = Math.max(180, Math.round(el.clientHeight * 0.65));
    el.scrollBy({ top: -step, behavior: 'smooth' });
  };

  const handleScrollDown = () => {
    const el = navScrollRef.current;
    if (!el) return;
    setTooltip(null);
    const step = Math.max(180, Math.round(el.clientHeight * 0.65));
    el.scrollBy({ top: step, behavior: 'smooth' });
  };

  const updateCollectionPosition = useCallback(() => {
    const button = collectionButtonRef.current;
    const sidebar = sidebarRef.current;
    if (!button || !sidebar) return;

    const iconRect = button.getBoundingClientRect();
    const sidebarRect = sidebar.getBoundingClientRect();
    const panelHeight = Math.min(420, window.innerHeight - 32);
    const anchorY = iconRect.top + iconRect.height / 2 - sidebarRect.top;
    const maxTop = Math.max(16, window.innerHeight - 16 - panelHeight - sidebarRect.top);
    const top = Math.max(16, Math.min(anchorY - 72, maxTop));
    const arrowTop = Math.max(24, Math.min(anchorY - top, panelHeight - 24));
    setPanelAnchor(previous =>
      previous.top === top && previous.arrowTop === arrowTop ? previous : { top, arrowTop }
    );
  }, []);

  // Refresh rolling Today counts and trial countdowns without requiring navigation.
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  useEffect(() => {
    if (collectionsOpen && isCreatingCollection) collectionInputRef.current?.focus();
  }, [collectionsOpen, isCreatingCollection]);

  useEffect(() => {
    if (!collectionsOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!collectionPanelRef.current?.contains(target) && !collectionButtonRef.current?.contains(target)) {
        setCollectionsOpen(false);
        setIsCreatingCollection(false);
        setEditingCollection(null);
        setConfirmDelete(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setCollectionsOpen(false);
        setIsCreatingCollection(false);
        setEditingCollection(null);
        setConfirmDelete(null);
        collectionButtonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [collectionsOpen]);

  useEffect(() => {
    if (!collectionsOpen) return;
    window.addEventListener('resize', updateCollectionPosition);
    document.addEventListener('scroll', updateCollectionPosition, true);
    return () => {
      window.removeEventListener('resize', updateCollectionPosition);
      document.removeEventListener('scroll', updateCollectionPosition, true);
    };
  }, [collectionsOpen, updateCollectionPosition]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
      setAdminUrl(isLocal ? '/admin' : 'https://admin.laterbox.dev');
      setIsExternalAdmin(!isLocal);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    if (!user) {
      setHasAdminAccess(false);
      return;
    }

    async function checkRole() {
      try {
        const token = await getToken();
        if (!token) return;
        const res = await fetch('/api/account/role', {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        if (!res.ok) return;
        const data = (await res.json()) as { role?: string; staffRole?: string | null };
        if (!isMounted) return;
        const isAdmin = Boolean(
          data?.staffRole === 'owner' ||
          data?.staffRole === 'admin' ||
          data?.staffRole === 'support' ||
          data?.staffRole === 'analyst' ||
          data?.role === 'owner' ||
          data?.role === 'admin'
        );
        setHasAdminAccess(isAdmin);
      } catch {
        // Ignore network errors
      }
    }

    checkRole();

    return () => {
      isMounted = false;
    };
  }, [user, getToken]);

  const todayCount = useMemo(() => recentInboxArrivals(items, now).length, [items, now]);
  const upcomingCount = useMemo(() => scheduleItems(items, 'upcoming', now).length, [items, now]);
  const somedayCount = useMemo(() => scheduleItems(items, 'someday', now).length, [items, now]);
  const plan = useMemo(() => presentEntitlement(entitlement, now), [entitlement, now]);

  const coreLinks = [
    { href: '/inbox', label: 'Inbox', icon: Inbox, count: inboxItems.length },
    { href: '/today', label: 'Today', icon: Clock, count: todayCount },
    { href: '/upcoming', label: 'Upcoming', icon: CalendarDays, count: upcomingCount },
    { href: '/someday', label: 'Someday', icon: CalendarClock, count: somedayCount },
    { href: '/starred', label: 'Starred', icon: Star, count: starredItems.length },
    { href: '/kept', label: 'Kept', icon: CheckCircle2, count: savedItems.length },
    { href: '/archived', label: 'Archived', icon: Archive, count: archivedItems.length },
    { href: '/trash', label: 'Recently Deleted', icon: Trash2, count: deletedItems.length },
  ];

  const systemLinks = useMemo(() => [
    { href: '/tutorial', label: 'Guide', icon: Compass },
    { href: '/downloads', label: 'Apps', icon: Download },
    { href: '/help', label: 'Help & FAQ', icon: HelpCircle },
    { href: '/settings', label: 'Settings', icon: Settings },
    ...(hasAdminAccess
      ? [{ href: adminUrl, label: 'Admin', icon: ShieldCheck, isExternal: isExternalAdmin }]
      : []),
  ], [hasAdminAccess, adminUrl, isExternalAdmin]);

  useEffect(() => {
    const el = navScrollRef.current;
    if (!el) return;
    const frame = window.requestAnimationFrame(updateScrollCue);
    const onScroll = () => updateScrollCue();
    el.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', updateScrollCue);
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateScrollCue) : null;
    observer?.observe(el);
    return () => {
      window.cancelAnimationFrame(frame);
      el.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', updateScrollCue);
      observer?.disconnect();
    };
  }, [updateScrollCue, systemLinks.length]);

  const navMask = scrollCue.canScrollUp && scrollCue.canScrollDown
    ? 'linear-gradient(to bottom, transparent 0%, black 48px, black calc(100% - 48px), transparent 100%)'
    : scrollCue.canScrollDown
      ? 'linear-gradient(to bottom, black 0%, black calc(100% - 48px), transparent 100%)'
      : scrollCue.canScrollUp
        ? 'linear-gradient(to bottom, transparent 0%, black 48px, black 100%)'
        : undefined;

  const isActive = (href: string) => {
    if (href === '/inbox') return pathname === '/inbox' || pathname === '/';
    if (href === '/downloads') return pathname === '/downloads' || pathname === '/download';
    if (href === '/trash') return pathname === '/trash' || pathname === '/deleted';
    if (href === '/admin') return pathname === '/admin' || pathname.startsWith('/admin/');
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const showTooltip = (element: HTMLElement, label: string) => {
    const bounds = element.getBoundingClientRect();
    setTooltip({
      label,
      left: bounds.right + 14,
      top: Math.max(24, Math.min(window.innerHeight - 24, bounds.top + bounds.height / 2)),
    });
  };

  const tooltipHandlers = (label: string) => ({
    onMouseEnter: (event: MouseEvent<HTMLElement>) => showTooltip(event.currentTarget, label),
    onMouseLeave: () => setTooltip(null),
    onFocus: (event: FocusEvent<HTMLElement>) => showTooltip(event.currentTarget, label),
    onBlur: () => setTooltip(null),
  });

  useEffect(() => {
    const hideOnScroll = () => setTooltip(null);
    document.addEventListener('scroll', hideOnScroll, true);
    window.addEventListener('resize', hideOnScroll);
    return () => {
      document.removeEventListener('scroll', hideOnScroll, true);
      window.removeEventListener('resize', hideOnScroll);
    };
  }, []);

  const railItemClass = (active: boolean) =>
    `laterbox-sidebar-item ${active ? 'laterbox-sidebar-item-active' : ''} relative group flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-2xl border transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]`;

  const renderLink = ({
    href, label, icon: Icon, count, isExternal,
  }: {
    href: string; label: string; icon: typeof Inbox; count?: number; isExternal?: boolean;
  }) => {
    const active = isActive(href);
    const content = (
      <>
        <Icon className="h-[26px] w-[26px]" strokeWidth={active ? 2.3 : 1.85} aria-hidden="true" />
        {Boolean(count) && (
          <span
            aria-hidden="true"
            className={`laterbox-sidebar-badge ${active ? 'laterbox-sidebar-badge-active' : ''} absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[9px] font-black leading-none tabular-nums`}
          >
            {Math.min(count ?? 0, 99)}{count && count > 99 ? '+' : ''}
          </span>
        )}
      </>
    );

    if (isExternal) {
      return (
        <a
          key={href}
          href={href}
          aria-label={label}
          {...tooltipHandlers(label)}
          onClick={() => setTooltip(null)}
          className={railItemClass(false)}
        >
          {content}
        </a>
      );
    }

    return (
      <Link
        key={href}
        href={href}
        aria-label={label}
        aria-current={active ? 'page' : undefined}
        {...tooltipHandlers(count ? `${label} (${count})` : label)}
        onClick={() => setTooltip(null)}
        className={railItemClass(active)}
      >
        {content}
      </Link>
    );
  };

  const closeCollections = () => {
    setCollectionsOpen(false);
    setIsCreatingCollection(false);
    setEditingCollection(null);
    setConfirmDelete(null);
    setCollectionError('');
  };

  const createNewCollection = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = newCollectionName.trim();
    if (!name || isSubmittingCollection) return;
    setIsSubmittingCollection(true);
    setCollectionError('');
    try {
      const created = await createCollection(name);
      setNewCollectionName('');
      closeCollections();
      if (created?.id) router.push(`/library/${created.id}`);
    } catch (error) {
      setCollectionError(error instanceof Error ? error.message : 'Could not create the collection.');
    } finally {
      setIsSubmittingCollection(false);
    }
  };

  const saveCollectionName = async (event: FormEvent<HTMLFormElement>, id: string) => {
    event.preventDefault();
    if (!collectionName.trim() || busyCollection) return;
    setBusyCollection(id);
    setCollectionError('');
    try {
      await renameCollection(id, collectionName.trim());
      setEditingCollection(null);
    } catch (error) {
      setCollectionError(error instanceof Error ? error.message : 'Could not rename the collection.');
    } finally {
      setBusyCollection(null);
    }
  };

  const removeCollection = async (id: string, active: boolean) => {
    if (busyCollection) return;
    setBusyCollection(id);
    setCollectionError('');
    try {
      await deleteCollection(id);
      setConfirmDelete(null);
      if (active) router.push('/inbox');
    } catch (error) {
      setCollectionError(error instanceof Error ? error.message : 'Could not delete the collection.');
    } finally {
      setBusyCollection(null);
    }
  };

  return (
    <aside
      ref={sidebarRef}
      aria-label="Dashboard sidebar"
      className="laterbox-grain-sidebar relative z-30 flex h-screen w-[84px] shrink-0 flex-col items-center bg-[var(--background)] px-3 pb-3 pt-4"
    >
      <Link
        href="/inbox"
        aria-label="LaterBox home"
        {...tooltipHandlers('LaterBox home')}
        onClick={() => setTooltip(null)}
        className="relative flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-2xl bg-[var(--accent)] transition-transform hover:-rotate-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
      >
        <Image src="/branding/laterbox-icon.png" alt="" fill priority sizes="52px" className="object-contain p-1.5" />
      </Link>

      <div className="my-4 h-px w-9 shrink-0 bg-[var(--border)]" aria-hidden="true" />

      <button
        type="button"
        onClick={onOpenCapture}
        aria-label="Save item"
        {...tooltipHandlers('Save Item · Ctrl + Alt + L')}
        className="laterbox-sidebar-capture-btn group flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-2xl border transition-all hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] cursor-pointer"
      >
        <Plus className="h-[28px] w-[28px] transition-transform group-hover:rotate-90" strokeWidth={2.6} aria-hidden="true" />
      </button>

      <div className="relative mt-4 flex min-h-0 w-full flex-1 flex-col">
        <button
          type="button"
          onClick={handleScrollUp}
          aria-label="Scroll up for more tabs"
          aria-hidden={!scrollCue.canScrollUp}
          tabIndex={scrollCue.canScrollUp ? 0 : -1}
          {...(scrollCue.canScrollUp ? tooltipHandlers('More tabs above') : {})}
          className={`laterbox-sidebar-scroll-btn absolute top-0.5 left-1/2 z-10 flex h-7 w-7 -translate-x-1/2 items-center justify-center rounded-full border transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
            scrollCue.canScrollUp
              ? 'translate-y-0 opacity-100 cursor-pointer'
              : 'pointer-events-none -translate-y-1 opacity-0'
          }`}
        >
          <ChevronUp className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
        </button>

        <div
          ref={navScrollRef}
          style={navMask ? { maskImage: navMask, WebkitMaskImage: navMask } : undefined}
          className="min-h-0 w-full flex-1 overflow-y-auto overflow-x-hidden pb-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <nav aria-label="Dashboard navigation" className="flex flex-col items-center gap-1.5">
            {coreLinks.map(renderLink)}
          </nav>

          <div className="my-4 flex justify-center" aria-hidden="true"><span className="h-px w-9 bg-[var(--border)]" /></div>

          <div className="flex flex-col items-center gap-1.5">
            {(() => {
              const collectionsActive = collectionsOpen || pathname.startsWith('/library/');
              return (
                <button
                  ref={collectionButtonRef}
                  type="button"
                  aria-label="Collections"
                  aria-expanded={collectionsOpen}
                  aria-controls="laterbox-collections-panel"
                  {...tooltipHandlers(collections.length ? `Collections (${collections.length})` : 'Collections')}
                  onClick={() => {
                    setTooltip(null);
                    if (collectionsOpen) closeCollections();
                    else {
                      updateCollectionPosition();
                      setCollectionsOpen(true);
                      setCollectionError('');
                    }
                  }}
                  className={railItemClass(collectionsActive) + ' mx-auto cursor-pointer'}
                >
                  <FolderOpen className="h-[26px] w-[26px]" strokeWidth={collectionsActive ? 2.3 : 1.9} aria-hidden="true" />
                  {collections.length > 0 && (
                    <span
                      aria-hidden="true"
                      className={`laterbox-sidebar-badge ${collectionsActive ? 'laterbox-sidebar-badge-active' : ''} absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[9px] font-black leading-none tabular-nums`}
                    >
                      {Math.min(collections.length, 99)}{collections.length > 99 ? '+' : ''}
                    </span>
                  )}
                </button>
              );
            })()}

            {renderLink({ href: '/earn', label: 'Earn', icon: Coins })}
          </div>

          <div className="my-4 flex justify-center" aria-hidden="true"><span className="h-px w-9 bg-[var(--border)]" /></div>

          <nav aria-label="Dashboard utilities" className="flex flex-col items-center gap-1.5">
            {systemLinks.map(renderLink)}
          </nav>
        </div>

        <button
          type="button"
          onClick={handleScrollDown}
          aria-label="Scroll down for more tabs"
          aria-hidden={!scrollCue.canScrollDown}
          tabIndex={scrollCue.canScrollDown ? 0 : -1}
          {...(scrollCue.canScrollDown ? tooltipHandlers('More tabs') : {})}
          className={`laterbox-sidebar-scroll-btn absolute bottom-0.5 left-1/2 z-10 flex h-7 w-7 -translate-x-1/2 items-center justify-center rounded-full border transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
            scrollCue.canScrollDown
              ? 'translate-y-0 opacity-100 cursor-pointer'
              : 'pointer-events-none translate-y-1 opacity-0'
          }`}
        >
          <ChevronDown className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
        </button>
      </div>

      <div className="mt-3 flex w-full shrink-0 flex-col items-center gap-2 border-t border-[var(--border)] pt-3">
        <Link
          href="/plans"
          aria-label={`Plans — ${plan.label || 'Free Plan'}`}
          {...tooltipHandlers(`Plans · ${plan.label || 'Free Plan'}`)}
          onClick={() => setTooltip(null)}
          aria-current={isActive('/plans') ? 'page' : undefined}
          className={railItemClass(isActive('/plans'))}
        >
          <Crown className="h-[25px] w-[25px]" strokeWidth={1.9} aria-hidden="true" />
        </Link>
        <StorageUsageIndicator />
        <div className="flex h-[52px] w-[52px] items-center justify-center">
          <CloudSyncIndicator
            compact
            className="!flex !h-[52px] !w-[52px] !items-center !justify-center !rounded-2xl [&_svg]:!h-[25px] [&_svg]:!w-[25px]"
          />
        </div>
      </div>

      {collectionsOpen && (
        <div
          ref={collectionPanelRef}
          id="laterbox-collections-panel"
          role="region"
          aria-label="Manage collections"
          style={{ top: panelAnchor.top }}
          className="absolute left-[calc(100%+8px)] z-50 flex h-[420px] max-h-[calc(100dvh-32px)] w-[320px] max-w-[calc(100vw-112px)] flex-col rounded-[22px] border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] shadow-[0_22px_75px_rgba(0,0,0,0.22)]"
        >
          <span
            aria-hidden="true"
            style={{ top: panelAnchor.arrowTop - 9 }}
            className="pointer-events-none absolute -left-[9px] z-10 h-[18px] w-[18px] rotate-45 border-b border-l border-[var(--border)] bg-[var(--card)]"
          />
          <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
            <div>
              <h2 className="text-sm font-black tracking-tight">Collections</h2>
              <p className="mt-1 text-[11px] text-[var(--muted)]">Keep related items together.</p>
            </div>
            <button
              type="button"
              onClick={closeCollections}
              aria-label="Close collections"
              className="rounded-xl p-2 text-[var(--muted)] hover:bg-[var(--subtle)] hover:text-[var(--foreground)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] cursor-pointer"
            >
              <X className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          </div>

          <div className="shrink-0 space-y-3 border-b border-[var(--border)] p-3.5">
            <button
              type="button"
              onClick={() => {
                setIsCreatingCollection(true);
                setEditingCollection(null);
                setConfirmDelete(null);
                setCollectionError('');
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-3 py-3 text-xs font-bold text-[var(--accent-foreground)] transition-all hover:brightness-95 focus-visible:outline-2 focus-visible:outline-[var(--accent)] cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" /> Create collection
            </button>

            {isCreatingCollection && (
              <form onSubmit={createNewCollection} className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--subtle)] p-3">
                <label htmlFor="laterbox-new-collection" className="text-xs font-bold text-[var(--muted)]">New collection name</label>
                <input
                  ref={collectionInputRef}
                  id="laterbox-new-collection"
                  type="text"
                  maxLength={80}
                  required
                  value={newCollectionName}
                  disabled={isSubmittingCollection}
                  onChange={event => setNewCollectionName(event.target.value)}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--field)] px-3 py-2 text-sm text-[var(--foreground)] outline-none focus:border-[var(--accent)]"
                  onKeyDown={event => { if (event.key === 'Escape') setIsCreatingCollection(false); }}
                  placeholder="e.g. Design inspiration"
                />
                <div className="flex gap-2">
                  <button type="submit" disabled={!newCollectionName.trim() || isSubmittingCollection} className="flex-1 rounded-lg bg-[var(--primary)] px-3 py-2 text-xs font-bold text-[var(--primary-foreground)] disabled:opacity-50 cursor-pointer">Save</button>
                  <button type="button" onClick={() => setIsCreatingCollection(false)} className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-bold text-[var(--muted)] hover:text-[var(--foreground)] cursor-pointer">Cancel</button>
                </div>
              </form>
            )}

          </div>

          <nav
            aria-label="Your collections"
            className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-3.5 py-3 [scrollbar-width:thin]"
          >
              {collections.map(col => {
                const href = `/library/${col.id}`;
                const active = pathname === href;
                const count = items.filter(item => !item.deleted_at && item.collections?.some(c => c.id === col.id)).length;
                return (
                  <div key={col.id} className="rounded-xl border border-transparent bg-[var(--subtle)] p-2 hover:border-[var(--border)]">
                    {editingCollection === col.id ? (
                      <form onSubmit={event => saveCollectionName(event, col.id)} className="flex items-center gap-1.5">
                        <input
                          type="text"
                          aria-label="Collection name"
                          autoFocus
                          maxLength={80}
                          value={collectionName}
                          disabled={Boolean(busyCollection)}
                          onChange={event => setCollectionName(event.target.value)}
                          className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--field)] px-2 py-2 text-xs text-[var(--foreground)] outline-none focus:border-[var(--accent)]"
                        />
                        <button type="submit" aria-label="Save collection name" disabled={!collectionName.trim() || Boolean(busyCollection)} className="rounded-lg bg-[var(--primary)] p-2 text-[var(--primary-foreground)] disabled:opacity-40 cursor-pointer"><Check className="h-3.5 w-3.5" /></button>
                        <button type="button" aria-label="Cancel rename" onClick={() => setEditingCollection(null)} className="rounded-lg p-2 text-[var(--muted)] hover:text-[var(--foreground)] cursor-pointer"><X className="h-3.5 w-3.5" /></button>
                      </form>
                    ) : confirmDelete === col.id ? (
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="flex-1 font-semibold text-rose-500">Delete collection? Items stay saved.</span>
                        <button
                          type="button"
                          disabled={Boolean(busyCollection)}
                          onClick={() => removeCollection(col.id, active)}
                          className="rounded-lg bg-red-600 px-3 py-2 font-bold text-white disabled:opacity-40 cursor-pointer"
                        >Delete</button>
                        <button type="button" onClick={() => setConfirmDelete(null)} className="rounded-lg px-2 py-2 font-bold text-[var(--muted)] hover:text-[var(--foreground)] cursor-pointer">Cancel</button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1">
                        <Link
                          href={href}
                          onClick={closeCollections}
                          aria-current={active ? 'page' : undefined}
                          className={`flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2 py-2 text-xs font-semibold transition-colors ${
                            active
                              ? 'bg-[var(--accent)] text-[var(--accent-foreground)]'
                              : 'text-[var(--muted)] hover:bg-[var(--card)] hover:text-[var(--foreground)]'
                          }`}
                        >
                          <FolderOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span className="truncate">{col.name}</span>
                          <span className={`ml-auto text-[10px] tabular-nums ${active ? 'text-[var(--accent-foreground)]/75' : 'text-[var(--muted)]'}`}>{count}</span>
                        </Link>
                        <button
                          type="button"
                          title={`Rename ${col.name}`}
                          aria-label={`Rename ${col.name}`}
                          disabled={Boolean(busyCollection)}
                          onClick={() => { setCollectionName(col.name); setEditingCollection(col.id); setConfirmDelete(null); setCollectionError(''); }}
                          className="rounded-lg p-2 text-[var(--muted)] hover:bg-[var(--card)] hover:text-[var(--foreground)] disabled:opacity-40 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          title={`Delete ${col.name}`}
                          aria-label={`Delete ${col.name}, keep items`}
                          disabled={Boolean(busyCollection)}
                          onClick={() => { setConfirmDelete(col.id); setEditingCollection(null); }}
                          className="rounded-lg p-2 text-[var(--muted)] hover:bg-rose-500/15 hover:text-rose-500 disabled:opacity-40 cursor-pointer"
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
              {collections.length === 0 && !isCreatingCollection && (
                <p className="rounded-xl bg-[var(--subtle)] px-4 py-5 text-center text-xs leading-6 text-[var(--muted)]">
                  No collections yet. Make one to group your saved things.
                </p>
              )}
          </nav>
          {collectionError && <p role="alert" className="shrink-0 border-t border-[var(--border)] bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-500">{collectionError}</p>}
        </div>
      )}
      {tooltip && typeof document !== 'undefined' && createPortal(
        <div
          role="tooltip"
          aria-hidden="true"
          style={{ left: tooltip.left, top: tooltip.top, transform: 'translateY(-50%)' }}
          className="laterbox-sidebar-tooltip pointer-events-none fixed z-[1000] max-w-[230px] whitespace-nowrap rounded-xl px-3 py-2 text-xs font-bold"
        >
          <span className="laterbox-sidebar-tooltip-arrow absolute -left-1 top-1/2 h-2 w-2 -translate-y-1/2 rotate-45" />
          {tooltip.label}
        </div>,
        document.body
      )}
    </aside>
  );
}
