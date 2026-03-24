import { db } from '@/lib/db';
import { computeMatchScore } from '@/lib/matching';

export async function enqueueMatchScoreJob(userId: string) {
  await db.matchScoreJob.upsert({
    where: { userId },
    create: { userId },
    update: {}, // already pending, no-op
  });
}

const userMatchSelect = {
  id: true,
  timezone: true,
  experience: true,
  onboardingCompleted: true,
  isLooking: true,
  lastActiveAt: true,
  skills: { select: { skillId: true } },
  goals: { select: { goal: true } },
} as const;

export async function recalculateScoresForUser(userId: string) {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: userMatchSelect,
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
    select: userMatchSelect,
  });

  const viewerInput = {
    skills: user.skills,
    goals: user.goals,
    timezone: user.timezone ?? 'UTC',
    experience: user.experience,
  };

  const ops = candidates.map((c) => {
    const candidateInput = {
      skills: c.skills,
      goals: c.goals,
      timezone: c.timezone ?? 'UTC',
      experience: c.experience,
    };

    const fwd = computeMatchScore(viewerInput, candidateInput);
    const rev = computeMatchScore(candidateInput, viewerInput);
    const score = Math.min(fwd, rev);

    const [u1, u2] = [userId, c.id].sort();
    return db.matchScore.upsert({
      where: { user1Id_user2Id: { user1Id: u1, user2Id: u2 } },
      create: { user1Id: u1, user2Id: u2, score },
      update: { score },
    });
  });

  await db.$transaction(ops);

  await db.matchScoreJob.deleteMany({ where: { userId } });
}
