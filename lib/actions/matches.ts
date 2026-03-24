'use server';

import { recalculateScoresForUser } from '@/lib/actions/match-scores';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { activePartnershipFilter } from '@/lib/partnerships';
import type { MatchFilters } from '@/lib/validations/filters';
import { DEFAULT_FILTERS } from '@/lib/validations/filters';

import type { Match } from '@/types';

/** Fetch matches for an already-authenticated user — no auth() call. */
export async function getMatchesForUser(
  viewerId: string,
  limit = 5,
  offset = 0,
  filters: MatchFilters = DEFAULT_FILTERS,
  processJob = true,
): Promise<{ matches: Match[]; totalCount: number }> {
  if (processJob && offset === 0) {
    const job = await db.matchScoreJob.findUnique({
      where: { userId: viewerId },
    });
    if (job) await recalculateScoresForUser(viewerId);
  }

  const viewer = await db.user.findUnique({
    where: { id: viewerId },
    include: {
      partnerships1: {
        where: activePartnershipFilter(viewerId),
        select: { user2Id: true },
      },
      partnerships2: {
        where: activePartnershipFilter(viewerId),
        select: { user1Id: true },
      },
      sentRequests: {
        where: { status: 'PENDING' },
        select: { receiverId: true, status: true },
      },
    },
  });

  if (!viewer) return { matches: [], totalCount: 0 };

  const partnerIds = [
    ...viewer.partnerships1.map((p) => p.user2Id),
    ...viewer.partnerships2.map((p) => p.user1Id),
  ];

  const requestStatusMap = new Map(
    viewer.sentRequests.map((r) => [r.receiverId, r.status]),
  );

  const excludedIds = [viewerId, ...partnerIds];
  const otherUserFilter = {
    isLooking: true,
    onboardingCompleted: true,
    id: { notIn: excludedIds },
    ...(filters.experience !== 'ALL' && { experience: filters.experience }),
    ...(filters.timezone !== 'ALL' && { timezone: filters.timezone }),
    ...(filters.goal !== 'ALL' && { goals: { some: { goal: filters.goal } } }),
  };

  const where = {
    OR: [
      { user1Id: viewerId, user2: otherUserFilter },
      { user2Id: viewerId, user1: otherUserFilter },
    ],
  };

  const includeUser = {
    skills: { include: { skill: true } },
    goals: true,
    badges: { include: { badge: true } },
  };

  const [rows, totalCount] = await Promise.all([
    db.matchScore.findMany({
      where,
      orderBy: { score: 'desc' },
      take: limit,
      skip: offset,
      include: {
        user1: { include: includeUser },
        user2: { include: includeUser },
      },
    }),
    db.matchScore.count({ where }),
  ]);

  const matches = JSON.parse(
    JSON.stringify(
      rows.map((r) => {
        const partner = r.user1Id === viewerId ? r.user2 : r.user1;
        const partnerId = r.user1Id === viewerId ? r.user2Id : r.user1Id;
        return {
          ...partner,
          matchScore: r.score,
          requestStatus: requestStatusMap.get(partnerId) ?? null,
        };
      }),
    ),
  ) as Match[];

  return { matches, totalCount };
}

export async function getMatches(
  limit = 5,
  offset = 0,
  filters: MatchFilters = DEFAULT_FILTERS,
  processJob = true,
): Promise<{ matches: Match[]; totalCount: number }> {
  const session = await auth();
  if (!session?.user?.id) return { matches: [], totalCount: 0 };
  return getMatchesForUser(session.user.id, limit, offset, filters, processJob);
}
