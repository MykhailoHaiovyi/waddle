'use client';

import { usePathname } from 'next/navigation';

import { DuckSvg } from '@/components/shared/duck-logo';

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
  const title = pageTitles[pathname] ?? 'Waddle';

  return (
    <header className="sticky top-0 z-50 h-13.5 lg:h-18.75 border-b border-border bg-[#0c0c0c] flex items-center px-4 lg:px-7 gap-3 shrink-0">
      {/* Logo — mobile only */}
      <div className="flex lg:hidden items-center gap-2">
        <DuckSvg className="w-5.5 h-6" />
        <span className="font-dm-mono font-bold text-[0.8125rem] text-[#e4e4e8]">
          Wad<span className="text-teal">dle</span>
        </span>
      </div>

      {/* Page title — desktop only */}
      <span className="hidden lg:block font-dm-mono font-bold text-base text-[#e4e4e8]">
        {title}
      </span>

      <div className="flex-1" />

      {/* Notification bell */}
      <button
        type="button"
        aria-label="Notifications"
        className="relative w-11 h-11 rounded-md border border-border bg-surface flex items-center justify-center text-sm hover:border-border-hv hover:bg-surface2 transition-colors shrink-0"
      >
        🔔
        <span className="absolute top-1.25 right-1.25 w-1.75 h-1.75 rounded-full bg-coral border-2 border-[#0c0c0c]" />
      </button>
    </header>
  );
}
