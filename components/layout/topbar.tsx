'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';

import { Bell } from 'lucide-react';

import {
  NotificationPanelDesktop,
  NotificationPanelMobile,
} from '@/components/layout/notification-panel';
import { DuckSvg } from '@/components/shared/duck-logo';
import { Button } from '@/components/ui/button';
import { Popover, PopoverTrigger } from '@/components/ui/popover';

import { useNotifications } from '@/hooks/notifications/use-notifications';
import { useNotificationsSubscription } from '@/hooks/notifications/use-notifications-subscription';

const pageTitles: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/matches': 'Find a Match',
  '/partner': 'My Partner',
  '/sessions': 'Sessions',
  '/achievements': 'Achievements',
  '/profile': 'Profile',
  '/matches/discover': 'Discover',
  '/matches/requests': 'Requests',
};

export function Topbar() {
  const pathname = usePathname();
  const title = pageTitles[pathname] ?? 'PairWaddle';
  const { unreadCount } = useNotifications();
  const [mobileOpen, setMobileOpen] = useState(false);

  useNotificationsSubscription();

  return (
    <>
      <header className="sticky top-0 z-50 bg-[#0c0c0c] flex flex-col shrink-0">
        {/* Safe area spacer — fills status bar height in PWA */}
        <div className="h-(--safe-top)" />

        {/* Content row */}
        <div className="border-b border-border h-13.5 lg:h-18.75 flex items-center pl-[max(1rem,var(--safe-left))] pr-[max(1rem,var(--safe-right))] lg:px-7 gap-3">
          {/* Logo — mobile only */}
          <div className="flex lg:hidden items-center gap-2">
            <DuckSvg className="w-5.5 h-6" />
            <span className="font-dm-mono font-bold text-[0.8125rem] text-[#e4e4e8]">
              Pair<span className="text-teal">Waddle</span>
            </span>
          </div>

          {/* Page title — desktop only */}
          <span className="hidden lg:block font-dm-mono font-bold text-base text-[#e4e4e8]">
            {title}
          </span>

          <div className="flex-1" />

          {/* Bell — mobile */}
          <Button
            variant="outline"
            aria-label="Notifications"
            onClick={() => setMobileOpen(true)}
            className="relative lg:hidden w-11 h-11 border-border bg-surface hover:border-border-hv hover:bg-surface2 cursor-pointer shrink-0"
          >
            <Bell className="w-4 h-4 text-[#e4e4e8]" />
            {unreadCount > 0 && (
              <span
                data-testid="notification-badge-mobile"
                className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-coral border-2 border-[#0c0c0c]"
              />
            )}
          </Button>

          {/* Bell — desktop */}
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                aria-label="Notifications"
                className="relative hidden lg:flex w-11 h-11 border-border bg-surface hover:border-border-hv hover:bg-surface2 cursor-pointer shrink-0"
              >
                <Bell className="w-4 h-4 text-[#e4e4e8]" />
                {unreadCount > 0 && (
                  <span
                    data-testid="notification-badge-desktop"
                    className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-coral border-2 border-[#0c0c0c]"
                  />
                )}
              </Button>
            </PopoverTrigger>

            <NotificationPanelDesktop />
          </Popover>
        </div>
      </header>

      <NotificationPanelMobile
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
      />
    </>
  );
}
