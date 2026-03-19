'use server';

import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { computeMatchScore } from '@/lib/matching';
import { activePartnershipFilter } from '@/lib/partnerships';

import type { Match } from '@/types';

/** Fetch matches for an already-authenticated user — no auth() call. */
export async function getMatchesForUser(
  viewerId: string,
  limit = 100,
): Promise<Match[]> {
  const viewer = await db.user.findUnique({
    where: { id: viewerId },
    include: {
      skills: true,
      goals: true,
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

  const partnerIds = new Set([
    ...viewer.partnerships1.map((p) => p.user2Id),
    ...viewer.partnerships2.map((p) => p.user1Id),
  ]);

  const requestStatusMap = new Map(
    viewer.sentRequests.map((r) => [r.receiverId, r.status]),
  );

  const candidates = await db.user.findMany({
    where: {
      isLooking: true,
      onboardingCompleted: true,
      id: { notIn: [viewerId, ...partnerIds] },
    },
    include: {
      skills: { include: { skill: true } },
      goals: true,
      badges: { include: { badge: true } },
    },
    take: limit,
  });

  const matches = candidates
    .map((candidate) => ({
      ...candidate,
      matchScore: computeMatchScore(
        {
          skills: viewer.skills,
          goals: viewer.goals,
          timezone: viewer.timezone ?? 'UTC',
          experience: viewer.experience,
        },
        {
          skills: candidate.skills,
          goals: candidate.goals,
          timezone: candidate.timezone ?? 'UTC',
          experience: candidate.experience,
        },
      ),
      requestStatus: requestStatusMap.get(candidate.id) ?? null,
    }))
    .sort((a, b) => b.matchScore - a.matchScore);

  return JSON.parse(JSON.stringify(matches)) as Match[];
}

export async function getMatches(limit = 100): Promise<Match[]> {
  const session = await auth();
  if (!session?.user?.id) return [];

  return getMatchesForUser(session.user.id, limit);
}
