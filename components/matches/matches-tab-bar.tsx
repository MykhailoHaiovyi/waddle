'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { useRequestCount } from '@/hooks/matches/use-requests';
import { useNavPrefetch } from '@/hooks/ui/use-nav-prefetch';

import { cn } from '@/lib/utils';

import { routeQueries } from '@/routes/route-queries';

const TABS = [
  { href: '/matches/discover', label: 'Discover', routeId: 'discover' },
  { href: '/matches/requests', label: 'Requests', routeId: 'requests' },
] as const;

const prefetchConfigs = Object.fromEntries(
  TABS.map(({ href, routeId }) => [href, routeQueries[routeId]]),
);

export function MatchesTabBar() {
  const pathname = usePathname();
  const { data: requestCount = 0 } = useRequestCount();
  const getPrefetchProps = useNavPrefetch(prefetchConfigs);

  const tabs = TABS.map((tab) => ({
    ...tab,
    isActive: pathname === tab.href || pathname.startsWith(`${tab.href}/`),
    count: tab.href === '/matches/requests' ? requestCount : 0,
  }));

  return (
    <div className="flex gap-0.5 rounded-lg bg-surface2 border border-border p-0.75 mb-5">
      {tabs.map(({ href, label, isActive, count }) => (
        <Link
          key={href}
          href={href}
          {...getPrefetchProps(href)}
          className={cn(
            'flex-1 flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium transition-colors select-none',
            isActive
              ? 'bg-surface text-foreground border border-border'
              : 'text-text-muted border border-transparent',
          )}
        >
          {label}
          {count > 0 && (
            <span className="inline-flex items-center justify-center min-w-4.5 h-4.5 px-1 rounded-full bg-coral text-[10px] font-bold leading-none text-[#0c0c0c]">
              {count}
            </span>
          )}
        </Link>
      ))}
    </div>
  );
}
