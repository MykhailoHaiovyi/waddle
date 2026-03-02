'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

type MatchesTabBarProps = {
  requestCount: number;
};

export function MatchesTabBar({ requestCount }: MatchesTabBarProps) {
  const pathname = usePathname();

  const tabs = [
    { href: '/matches/discover', label: 'Discover' },
    { href: '/matches/requests', label: 'Requests', count: requestCount },
  ] as const;

  return (
    <div className="flex gap-0.5 rounded-lg bg-surface2 border border-border p-[3px] mb-5">
      {tabs.map(({ href, label, ...rest }) => {
        const isActive = pathname === href || pathname.startsWith(`${href}/`);
        const count = 'count' in rest ? rest.count : 0;

        return (
          <Link
            key={href}
            href={href}
            className={cn(
              'flex-1 flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium transition-colors select-none',
              isActive
                ? 'bg-surface text-foreground border border-border'
                : 'text-text-muted border border-transparent',
            )}
          >
            {label}
            {count > 0 && (
              <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-coral text-[10px] font-bold leading-none text-[#0c0c0c]">
                {count}
              </span>
            )}
          </Link>
        );
      })}
    </div>
  );
}
