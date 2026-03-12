'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { useNavPrefetch } from '@/hooks/use-nav-prefetch';

import { cn } from '@/lib/utils';

import { routeQueries } from '@/routes/route-queries';

import { navItems } from './nav-items';

const tabs = navItems.filter(
  ({ id }) => id !== 'achievements' && id !== 'account',
); // Hide Achievements and Account from bottom nav for now, as they are less frequently used

export function BottomNav() {
  const pathname = usePathname();
  const getPrefetchProps = useNavPrefetch(routeQueries);

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-surface border-t border-border flex z-100 pb-[env(safe-area-inset-bottom,0)]">
      {tabs.map(({ id, href, activePrefix, label, icon: Icon }) => {
        const base = activePrefix ?? href;
        const isActive =
          pathname === href ||
          pathname.startsWith(`${base}/`) ||
          pathname === base;
        return (
          <Link
            key={id}
            href={href}
            className={cn(
              'flex-1 flex flex-col items-center justify-center pt-2.5 pb-2 gap-1 text-[0.6875rem] transition-colors select-none',
              isActive ? 'text-teal' : 'text-text-muted',
            )}
            {...getPrefetchProps(id)}
          >
            <Icon className="w-5 h-5" />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
