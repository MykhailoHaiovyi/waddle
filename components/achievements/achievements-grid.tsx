import { BadgeItem } from '@/components/achievements/badge-item';

import { BADGE_CATEGORY_ORDER } from '@/lib/constants';

import type { BadgeWithEarned } from '@/types';

type AchievementsGridProps = {
  badges: BadgeWithEarned[];
};

export function AchievementsGrid({ badges }: AchievementsGridProps) {
  // Group badges by category, preserving the canonical order from BADGE_CATEGORY_ORDER.
  // Any badge added to BADGES automatically appears here — no slug lists to maintain.
  const grouped = BADGE_CATEGORY_ORDER.map((category) => ({
    category,
    badges: badges.filter((b) => b.category === category),
  })).filter(({ badges: b }) => b.length > 0);

  return (
    <div className="flex flex-col gap-6">
      {grouped.map(({ category, badges: categoryBadges }) => {
        const earnedCount = categoryBadges.filter(
          (b) => b.earnedAt !== null,
        ).length;

        return (
          <section key={category}>
            <div className="mb-3 flex items-baseline gap-2">
              <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
                {category}
              </h2>
              <span className="text-xs text-text-muted">
                {earnedCount}/{categoryBadges.length}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
              {categoryBadges.map((badge) => (
                <BadgeItem key={badge.slug} badge={badge} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
