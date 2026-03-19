'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { matchesQueryKey } from '@/hooks/use-matches';
import { useNavPrefetch } from '@/hooks/use-nav-prefetch';
import { requestsQueryKey, useRequestCount } from '@/hooks/use-requests';

import { getMatches } from '@/lib/actions/matches';
import { getIncomingRequests } from '@/lib/actions/partner-requests';
import { cn } from '@/lib/utils';

const TABS = [
  {
    href: '/matches/discover',
    label: 'Discover',
    prefetch: {
      queryKey: matchesQueryKey,
      queryFn: getMatches,
      staleTime: 5 * 60 * 1000,
    },
  },
  {
    href: '/matches/requests',
    label: 'Requests',
    prefetch: {
      queryKey: requestsQueryKey,
      queryFn: getIncomingRequests,
      staleTime: 30 * 1000,
    },
  },
];

const prefetchConfigs = Object.fromEntries(
  TABS.map(({ href, prefetch }) => [href, prefetch]),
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
