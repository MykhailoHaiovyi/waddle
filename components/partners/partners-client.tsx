'use client';

import { useEffect } from 'react';
import Link from 'next/link';

import { Search } from 'lucide-react';
import { useSession } from 'next-auth/react';

import { matchesPrefetchConfig } from '@/hooks/matches/use-matches';
import { useMyPartners } from '@/hooks/partners/use-my-partners';
import { useNavPrefetch } from '@/hooks/ui/use-nav-prefetch';

import { usePresenceStore } from '@/store/presence-store';

import { EmptyPartnerSlot } from './empty-partner-slot';
import { PartnerCard } from './partner-card';
import { PartnersSkeleton } from './partners-skeleton';

export function PartnersClient() {
  const { data: session } = useSession();
  const { joinRoom, leaveRoom } = usePresenceStore();

  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId) return;
    joinRoom('partners', userId);
    return () => leaveRoom('partners');
  }, [session?.user?.id, joinRoom, leaveRoom]);

  const { data, isLoading } = useMyPartners();
  const getPrefetchProps = useNavPrefetch({ discover: matchesPrefetchConfig });

  if (isLoading) return <PartnersSkeleton />;

  const partners = data?.partners ?? [];
  const maxPartners = data?.maxPartners ?? 2;
  const emptySlots = Math.max(0, maxPartners - partners.length);

  return (
    <div>
      <div className="mb-6 flex items-end justify-between">
        <div>
          <p className="text-[11px] uppercase tracking-widest text-text-muted">
            Active Partnerships
          </p>
          <p className="text-3xl font-bold text-foreground">
            {partners.length}{' '}
            <span className="text-text-muted">/ {maxPartners}</span>
          </p>
        </div>
        {emptySlots > 0 && (
          <Link
            href="/matches/discover"
            className="rounded-lg border border-border px-3 py-1.5 text-sm text-text-dim transition-colors hover:border-teal hover:text-teal"
            {...getPrefetchProps('discover')}
          >
            <Search className="mr-1.5 inline h-3.5 w-3.5" />
            Find more
          </Link>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {partners.map((p) => (
          <PartnerCard key={p.partnershipId} data={p} />
        ))}
        {Array.from({ length: emptySlots }).map((_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: static empty slots
          <EmptyPartnerSlot key={i} />
        ))}
      </div>
    </div>
  );
}
