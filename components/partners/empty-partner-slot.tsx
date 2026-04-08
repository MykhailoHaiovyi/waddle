'use client';

import Link from 'next/link';

import { ArrowRight, UserPlus } from 'lucide-react';

import { buttonVariants } from '@/components/ui/button';

import { matchesPrefetchConfig } from '@/hooks/matches/use-matches';
import { useNavPrefetch } from '@/hooks/ui/use-nav-prefetch';

import { cn } from '@/lib/utils';

export function EmptyPartnerSlot() {
  const getPrefetchProps = useNavPrefetch({ discover: matchesPrefetchConfig });

  return (
    <Link
      href="/matches/discover"
      className="group flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border p-10 text-center transition-colors hover:border-teal"
      {...getPrefetchProps('discover')}
    >
      <UserPlus className="w-8 h-8 text-teal opacity-50 transition-opacity group-hover:opacity-100" />
      <div>
        <p className="text-[13px] font-semibold text-text-dim">Add a partner</p>
        <p className="mt-0.5 text-[11px] text-text-muted">
          Accept a request or browse matches
        </p>
      </div>
      <span
        className={cn(
          buttonVariants({ variant: 'outline', size: 'sm' }),
          'transition-colors group-hover:border-teal group-hover:text-teal',
        )}
      >
        Find matches <ArrowRight />
      </span>
    </Link>
  );
}
