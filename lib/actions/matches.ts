'use server';

import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { computeMatchScore } from '@/lib/matching';

import type { Match } from '@/types';

function activeRelationFilter() {
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  return {
    status: 'ACTIVE' as const,
    NOT: {
      AND: [
        { startedAt: { lte: sevenDaysAgo } },
        { sessions: { none: { createdAt: { gte: sevenDaysAgo } } } },
      ],
    },
  };
}

export async function getMatches(): Promise<Match[]> {
  const session = await auth();
  if (!session?.user?.id) return [];

  const viewerId = session.user.id;

  const viewer = await db.user.findUnique({
    where: { id: viewerId },
    include: {
      skills: true,
      goals: true,
      partnerships1: {
        where: activeRelationFilter(),
        select: { user2Id: true },
      },
      partnerships2: {
        where: activeRelationFilter(),
        select: { user1Id: true },
      },
      sentRequests: {
        where: { status: 'PENDING' },
        select: { receiverId: true, status: true },
      },
    },
  });

  if (!viewer) {
    return [];
  }

  // Collect IDs to exclude: self + active partners
  const partnerIds = new Set([
    ...viewer.partnerships1.map((p) => p.user2Id),
    ...viewer.partnerships2.map((p) => p.user1Id),
  ]);

  // Build a map of sent request statuses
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

  // Serialize dates for client component
  return JSON.parse(JSON.stringify(matches)) as Match[];
}

export async function sendRequest(receiverId: string, score: number) {
  const session = await auth();
  if (!session?.user?.id) return { error: 'Unauthorized' };

  const senderId = session.user.id;

  if (senderId === receiverId) {
    return { error: 'Cannot send a request to yourself' };
  }

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const receiverActiveCount = await db.partnership.count({
    where: {
      status: 'ACTIVE',
      OR: [{ user1Id: receiverId }, { user2Id: receiverId }],
      NOT: {
        AND: [
          { startedAt: { lte: sevenDaysAgo } },
          { sessions: { none: { createdAt: { gte: sevenDaysAgo } } } },
        ],
      },
    },
  });

  if (receiverActiveCount >= 2) {
    return { error: 'This user already has 2 active partners' };
  }

  await db.partnerRequest.upsert({
    where: { senderId_receiverId: { senderId, receiverId } },
    update: { status: 'PENDING', score, createdAt: new Date() },
    create: { senderId, receiverId, score, status: 'PENDING' },
  });

  return { success: true };
}
