'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { AppSidebar } from './AppSidebar';
import { AppTopHeader } from './AppTopHeader';
import { QuickCaptureModal } from '../inbox/QuickCaptureModal';
import { useItems } from '@/lib/store/ItemContext';
import { readAppearanceMode, applyAppearance, APPEARANCE_EVENT } from '@/lib/utils/appearancePreference';
import { Inbox, Star, Settings, Plus } from 'lucide-react';

import { InboxNotificationController } from '../notifications/InboxNotifications';
import { SearchModal } from '../search/SearchModal';

export function AppShell({ children }: { children: React.ReactNode }) {
  const [captureOpen, setCaptureOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const pathname = usePathname();
  const { inboxItems } = useItems();

  // Apply the same system / light / dark mode semantics as the native apps.
  // The media listener keeps System mode current while this tab is open.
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

  // Listen to custom open-search-modal event (e.g. from omnibar buttons)
  useEffect(() => {
    const handleOpenSearchModal = () => {
      setSearchOpen(true);
    };
    window.addEventListener('open-search-modal', handleOpenSearchModal);
    return () => window.removeEventListener('open-search-modal', handleOpenSearchModal);
  }, []);

  // Keyboard shortcut: Control + Option + L (on Mac) / Ctrl + Alt + L (on PC) to open quick capture
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isCtrlOptL =
        e.ctrlKey &&
        e.altKey &&
        (e.code === 'KeyL' || e.key.toLowerCase() === 'l' || e.key === '¬');

      if (isCtrlOptL) {
        e.preventDefault();
        if (document.querySelector('dialog:modal')) return;
        setCaptureOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Keyboard shortcut: meta+k or ctrl+k opens Search Modal or focuses on-page search bar
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        if (document.querySelector('dialog:modal')) {
          e.preventDefault();
          return;
        }
        // If search modal is already open, toggle it closed
        if (searchOpen) {
          e.preventDefault();
          setSearchOpen(false);
          return;
        }

        // Check if there is an active, visible on-page search bar available
        const candidateInputs = Array.from(
          document.querySelectorAll<HTMLInputElement>(
            'input[data-search-input], input[type="text"][placeholder*="Search" i], input[type="text"][placeholder*="Filter" i], input[type="search"]'
          )
        );

        const onPageSearchInput = candidateInputs.find((input) => {
          if (input.disabled) return false;
          const rect = input.getBoundingClientRect();
          return (
            rect.width > 0 &&
            rect.height > 0 &&
            window.getComputedStyle(input).visibility !== 'hidden' &&
            window.getComputedStyle(input).display !== 'none'
          );
        });

        if (onPageSearchInput) {
          e.preventDefault();
          onPageSearchInput.focus();
          onPageSearchInput.select();
          onPageSearchInput.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } else {
          e.preventDefault();
          setSearchOpen(true);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [searchOpen]);

  const mobileNavItems = [
    { href: '/inbox', label: 'Inbox', icon: <Inbox className="w-5 h-5" />, badge: inboxItems.length || undefined },
    { href: '/starred', label: 'Starred', icon: <Star className="w-5 h-5" /> },
    { href: '/settings', label: 'Settings', icon: <Settings className="w-5 h-5" /> },
  ];

  return (
    <div className="laterbox-app laterbox-grain-canvas flex h-screen w-full bg-[var(--background)] overflow-hidden text-[var(--foreground)]">
      <InboxNotificationController />
      {/* Desktop Sidebar */}
      <div className="hidden md:flex shrink-0">
        <AppSidebar onOpenCapture={() => setCaptureOpen(true)} />
      </div>

      {/* Main Content Area */}
      <div className="laterbox-grain-content flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-[var(--background)]">
        {/* Top Header: Title, Centered Search, AI Organize, Save Item, Settings & Profile */}
        <AppTopHeader />

        {/* Page Content: locked viewport for Inbox, scrollable for other pages */}
        <main
          className={`flex-1 min-h-0 flex flex-col ${
            pathname === '/inbox' || pathname === '/' || pathname === '/today' || pathname === '/upcoming' || pathname === '/settings' || pathname.startsWith('/settings/')
              ? 'overflow-hidden pb-[calc(4.5rem+env(safe-area-inset-bottom,0px))] md:pb-3.5'
              : 'overflow-y-auto overscroll-y-contain pb-[calc(5rem+env(safe-area-inset-bottom,0px))] md:pb-10'
          }`}
        >
          {children}
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 h-[calc(4rem+env(safe-area-inset-bottom,0px))] pb-[env(safe-area-inset-bottom,0px)] bg-[var(--background)]/95 backdrop-blur-lg border-t border-[var(--border)] flex items-center justify-around px-2 z-30">
          {mobileNavItems.map(({ href, label, icon, badge }) => {
            const isActive = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                className={`relative flex flex-col items-center justify-center py-1 px-3.5 rounded-xl transition-colors ${
                  isActive
                    ? 'text-[var(--accent-foreground)] font-bold bg-[var(--accent)]'
                    : 'text-[var(--muted)] font-medium hover:text-[var(--foreground)]'
                }`}
              >
                <div className="relative">
                  {icon}
                  {badge !== undefined && (
                    <span className="absolute -top-1 -right-2 px-1 min-w-4 h-4 rounded-full bg-[var(--primary)] text-[var(--primary-foreground)] text-[9px] font-mono font-bold flex items-center justify-center">
                      {badge}
                    </span>
                  )}
                </div>
                <span className="text-[10px] tracking-tight mt-0.5">{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Quick Capture Floating Modal */}
      <QuickCaptureModal isOpen={captureOpen} onClose={() => setCaptureOpen(false)} />

      {/* Global Spotlight Search Modal */}
      <SearchModal isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
