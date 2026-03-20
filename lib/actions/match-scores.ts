'use server';

import { db } from '@/lib/db';
import { computeMatchScore } from '@/lib/matching';

export async function enqueueMatchScoreJob(userId: string) {
  await db.matchScoreJob.upsert({
    where: { userId },
    create: { userId },
    update: {}, // already pending, no-op
  });
}

export async function recalculateScoresForUser(userId: string) {
  const user = await db.user.findUnique({
    where: { id: userId },
    include: { skills: true, goals: true },
  });
  if (!user || !user.onboardingCompleted) return;

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const candidates = await db.user.findMany({
    where: {
      isLooking: true,
      onboardingCompleted: true,
      id: { not: userId },
      OR: [{ lastActiveAt: { gte: thirtyDaysAgo } }, { lastActiveAt: null }],
    },
    include: { skills: true, goals: true },
  });

  const viewerInput = {
    skills: user.skills,
    goals: user.goals,
    timezone: user.timezone ?? 'UTC',
    experience: user.experience,
  };

  await db.$transaction(async (tx) => {
    for (const c of candidates) {
      const candidateInput = {
        skills: c.skills,
        goals: c.goals,
        timezone: c.timezone ?? 'UTC',
        experience: c.experience,
      };

      await tx.matchScore.upsert({
        where: {
          viewerId_candidateId: { viewerId: userId, candidateId: c.id },
        },
        create: {
          viewerId: userId,
          candidateId: c.id,
          score: computeMatchScore(viewerInput, candidateInput),
        },
        update: { score: computeMatchScore(viewerInput, candidateInput) },
      });

      await tx.matchScore.upsert({
        where: {
          viewerId_candidateId: { viewerId: c.id, candidateId: userId },
        },
        create: {
          viewerId: c.id,
          candidateId: userId,
          score: computeMatchScore(candidateInput, viewerInput),
        },
        update: { score: computeMatchScore(candidateInput, viewerInput) },
      });
    }

    await tx.matchScoreJob.delete({ where: { userId } });
  });
}
