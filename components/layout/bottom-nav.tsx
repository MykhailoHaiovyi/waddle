'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { useNavBadges } from '@/hooks/ui/use-nav-badges';
import { useNavPrefetch } from '@/hooks/ui/use-nav-prefetch';
import { useScrollDirection } from '@/hooks/ui/use-scroll-direction';

import { cn } from '@/lib/utils';

import { routeQueries } from '@/routes/route-queries';

import { navItems } from './nav-items';

const tabs = navItems.filter(
  ({ id }) => id !== 'achievements' && id !== 'account',
); // Hide Achievements and Account from bottom nav for now, as they are less frequently used

export function BottomNav() {
  const pathname = usePathname();
  const getPrefetchProps = useNavPrefetch(routeQueries);
  const badges = useNavBadges();
  const scrollDirection = useScrollDirection(10, pathname);

  return (
    <nav
      className={`lg:hidden fixed bottom-0 left-0 right-0 bg-surface border-t border-border flex z-100 pb-(--safe-bottom) pl-(--safe-left) pr-(--safe-right) transition-transform duration-300 ${scrollDirection === 'down' ? 'translate-y-full' : 'translate-y-0'}`}
    >
      {tabs.map(({ id, href, activePrefix, label, icon: Icon }) => {
        const base = activePrefix ?? href;
        const isActive =
          pathname === href ||
          pathname.startsWith(`${base}/`) ||
          pathname === base;
        const count = badges[id] ?? 0;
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
            <span className="relative">
              <Icon className="w-5 h-5" />
              {count > 0 && (
                <span className="absolute -top-1 -right-1.5 text-[0.5rem] font-bold leading-none bg-coral text-white rounded-full min-w-[0.875rem] h-[0.875rem] flex items-center justify-center px-0.5">
                  {count > 9 ? '9+' : count}
                </span>
              )}
            </span>
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
