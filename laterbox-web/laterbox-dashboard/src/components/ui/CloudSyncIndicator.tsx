'use client';

import React from 'react';
import { useItems } from '@/lib/store/ItemContext';
import { useAuth } from '@/lib/store/AuthContext';
import {
  Cloud,
  CloudOff,
  RefreshCw,
  AlertCircle,
  ArrowDownCircle,
  ArrowUpCircle,
  ArrowUpDown,
} from 'lucide-react';

export function CloudSyncIndicator({
  compact = false,
  fullWidth = false,
  className = '',
}: {
  compact?: boolean;
  fullWidth?: boolean;
  className?: string;
}) {
  const {
    syncStatus,
    syncNow,
    pullChanges,
    pushChanges,
    pullAndPushChanges,
    pendingPullCount,
    pendingPushCount,
    isPulling,
    isPushing,
  } = useItems();
  const { user, isGuest } = useAuth();

  const getStatusDetails = () => {
    if (isGuest || !user) {
      return {
        icon: <CloudOff className="w-3.5 h-3.5 text-current" />,
        compactTone: '',
        label: 'Offline (local)',
        tooltip: isGuest
          ? 'Guest mode — items stored locally in browser storage.'
          : 'Sign in to sync your items across devices.',
        color: 'bg-[var(--card)] border border-[var(--border)] text-[var(--muted)]',
        badge: null,
        onClick: () => window.location.assign('/login'),
      };
    }

    if (isPulling) {
      return {
        icon: <RefreshCw className="w-3.5 h-3.5 text-current animate-spin" />,
        compactTone: '!text-[var(--accent)]',
        label: 'Pulling…',
        tooltip: 'Pulling latest changes from cloud…',
        color: 'bg-[var(--accent)] border border-[var(--accent)] text-[var(--accent-foreground)]',
        badge: null,
        onClick: () => {},
      };
    }

    if (isPushing) {
      return {
        icon: <RefreshCw className="w-3.5 h-3.5 text-current animate-spin" />,
        compactTone: '!text-[var(--accent)]',
        label: 'Pushing…',
        tooltip: 'Pushing local edits to cloud…',
        color: 'bg-[var(--accent)] border border-[var(--accent)] text-[var(--accent-foreground)]',
        badge: null,
        onClick: () => {},
      };
    }

    if (syncStatus === 'syncing') {
      return {
        icon: <RefreshCw className="w-3.5 h-3.5 text-current animate-spin" />,
        compactTone: '!text-[var(--accent)]',
        label: 'Syncing…',
        tooltip: 'Resolving conflicts & syncing with Supabase cloud…',
        color: 'bg-[var(--accent)] border border-[var(--accent)] text-[var(--accent-foreground)]',
        badge: null,
        onClick: () => {},
      };
    }

    // Both Pull & Push available
    if (pendingPullCount > 0 && pendingPushCount > 0) {
      return {
        icon: <ArrowUpDown className="w-3.5 h-3.5 text-current" />,
        compactTone: '',
        label: `Pull & Push (${pendingPullCount}↓ • ${pendingPushCount}↑)`,
        tooltip: `${pendingPullCount} incoming and ${pendingPushCount} unpushed changes. Pull remote changes first, then push local edits.`,
        color: 'bg-[color-mix(in_srgb,var(--accent)_22%,var(--card))] border border-[var(--accent)] text-[var(--foreground)]',
        badge: `${pendingPullCount + pendingPushCount}`,
        onClick: () => pullAndPushChanges(),
      };
    }

    // Pull available
    if (pendingPullCount > 0) {
      return {
        icon: <ArrowDownCircle className="w-3.5 h-3.5 text-current" />,
        compactTone: '',
        label: `Pull Changes (${pendingPullCount})`,
        tooltip: `${pendingPullCount} cloud change${pendingPullCount === 1 ? '' : 's'} available. Click to pull.`,
        color: 'bg-[color-mix(in_srgb,var(--accent)_22%,var(--card))] border border-[var(--accent)] text-[var(--foreground)]',
        badge: `${pendingPullCount}`,
        onClick: () => pullChanges(),
      };
    }

    // Push available
    if (pendingPushCount > 0) {
      return {
        icon: <ArrowUpCircle className="w-3.5 h-3.5 text-current" />,
        compactTone: '',
        label: `Push Changes (${pendingPushCount})`,
        tooltip: `${pendingPushCount} unpushed local change${pendingPushCount === 1 ? '' : 's'}. Click to push.`,
        color: 'bg-[color-mix(in_srgb,var(--accent)_22%,var(--card))] border border-[var(--accent)] text-[var(--foreground)]',
        badge: `${pendingPushCount}`,
        onClick: () => pushChanges(),
      };
    }

    switch (syncStatus) {
      case 'offline':
        return {
          icon: <CloudOff className="w-3.5 h-3.5 text-amber-500" />,
          compactTone: '!text-amber-500',
          label: 'Offline',
          tooltip: 'Cloud sync unavailable. Showing cached data. Click to retry.',
          color: 'bg-amber-500/15 border border-amber-500/35 text-amber-600 dark:text-amber-300',
          badge: null,
          onClick: () => syncNow(),
        };
      case 'error':
        return {
          icon: <AlertCircle className="w-3.5 h-3.5 text-amber-500" />,
          compactTone: '!text-amber-500',
          label: 'Sync Failed',
          tooltip: 'Could not reach cloud. Click to retry.',
          color: 'bg-amber-500/15 border border-amber-500/35 text-amber-600 dark:text-amber-300',
          badge: null,
          onClick: () => syncNow(),
        };
      case 'synced':
      default:
        return {
          icon: <Cloud className="w-3.5 h-3.5 text-current" />,
          compactTone: '',
          label: 'Synced',
          tooltip: 'All changes saved and synced with cloud. Click to check for updates.',
          color: 'bg-[var(--accent)] border border-[var(--accent)] text-[var(--accent-foreground)]',
          badge: null,
          onClick: () => syncNow(),
        };
    }
  };

  const status = getStatusDetails();

  if (compact) {
    return (
      <button
        type="button"
        onClick={status.onClick}
        aria-label={`${status.label}: ${status.tooltip}`}
        title={status.tooltip}
        className={`laterbox-sidebar-item relative rounded-2xl border transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] cursor-pointer ${status.compactTone} ${className}`}
      >
        {status.icon}
        {status.badge && (
          <span className="laterbox-sidebar-badge absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[9px] font-black leading-none tabular-nums">
            {status.badge}
          </span>
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={status.onClick}
      title={status.tooltip}
      className={`inline-flex items-center gap-1.5 px-3 ${
        fullWidth
          ? 'w-full justify-center py-2 rounded-lg'
          : 'py-1 rounded-full'
      } text-xs font-semibold tracking-tight transition-all duration-150 hover:opacity-90 cursor-pointer shadow-xs ${status.color} ${className}`}
    >
      {status.icon}
      <span>{status.label}</span>
    </button>
  );
}
