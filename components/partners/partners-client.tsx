'use client';

import Link from 'next/link';

import { useMyPartners } from '@/hooks/use-my-partners';

import { EmptyPartnerSlot } from './empty-partner-slot';
import { PartnerCard } from './partner-card';
import { PartnersSkeleton } from './partners-skeleton';

export function PartnersClient() {
  const { data, isLoading } = useMyPartners();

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
        <Link
          href="/matches"
          className="rounded-lg border border-border px-3 py-1.5 text-sm text-text-dim transition-colors hover:border-teal hover:text-teal"
        >
          ⟳ Find more
        </Link>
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
