'use server';

import { recalculateScoresForUser } from '@/lib/actions/match-scores';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { activePartnershipFilter } from '@/lib/partnerships';

import type { Match } from '@/types';

/** Fetch matches for an already-authenticated user — no auth() call. */
export async function getMatchesForUser(
  viewerId: string,
  limit = 100,
  processJob = true,
): Promise<Match[]> {
  if (processJob) {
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

  if (!viewer) return [];

  const partnerIds = [
    ...viewer.partnerships1.map((p) => p.user2Id),
    ...viewer.partnerships2.map((p) => p.user1Id),
  ];

  const requestStatusMap = new Map(
    viewer.sentRequests.map((r) => [r.receiverId, r.status]),
  );

  const rows = await db.matchScore.findMany({
    where: {
      viewerId,
      candidateId: { notIn: [viewerId, ...partnerIds] },
      candidate: { isLooking: true, onboardingCompleted: true },
    },
    orderBy: { score: 'desc' },
    take: limit,
    include: {
      candidate: {
        include: {
          skills: { include: { skill: true } },
          goals: true,
          badges: { include: { badge: true } },
        },
      },
    },
  });

  return JSON.parse(
    JSON.stringify(
      rows.map((r) => ({
        ...r.candidate,
        matchScore: r.score,
        requestStatus: requestStatusMap.get(r.candidateId) ?? null,
      })),
    ),
  ) as Match[];
}

export async function getMatches(
  limit = 100,
  processJob = true,
): Promise<Match[]> {
  const session = await auth();
  if (!session?.user?.id) return [];
  return getMatchesForUser(session.user.id, limit, processJob);
}
