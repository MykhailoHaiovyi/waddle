'use client';

import { BadgeItem } from '@/components/achievements/badge-item';

import type { BadgeWithEarned } from '@/types';

type Props = { badges: BadgeWithEarned[] };

export function UserBadgeList({ badges }: Props) {
  const groups = badges.reduce<Record<string, BadgeWithEarned[]>>((acc, b) => {
    if (!acc[b.category]) acc[b.category] = [];
    acc[b.category].push(b);
    return acc;
  }, {});

  return (
    <div className="flex flex-col gap-4">
      {Object.entries(groups).map(([category, items]) => (
        <section key={category}>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-text-muted">
            {category}
          </h3>

          <div className="flex flex-col gap-2">
            {items.map((badge) => (
              <BadgeItem key={badge.slug} badge={badge} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
