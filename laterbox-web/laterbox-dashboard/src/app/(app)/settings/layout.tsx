// laterbox-web/laterbox-dashboard/src/app/(app)/settings/layout.tsx
import type { ReactNode } from 'react';
import { SettingsSidebar } from '@/components/settings/SettingsSidebar';

export default function SettingsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="laterbox-settings flex h-full min-h-0 w-full flex-col overflow-hidden bg-transparent px-3 pb-2 text-[var(--foreground)] sm:px-4 sm:pb-3 lg:px-5">
      <SettingsSidebar />
      <div id="settings-content" className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain bg-transparent">
        {children}
      </div>
    </div>
  );
}
