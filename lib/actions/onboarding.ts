'use server';

import { enqueueMatchScoreJob } from '@/lib/actions/match-scores';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import type { OnboardingData } from '@/lib/validations/onboarding';
import { onboardingSchema } from '@/lib/validations/onboarding';

export async function completeOnboarding(data: OnboardingData) {
  const session = await auth();

  if (!session?.user?.id) {
    return { error: 'Unauthorized' };
  }

  const parsed = onboardingSchema.safeParse(data);

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid data' };
  }

  const { skills, goals, experience, timezone, contactInfo } = parsed.data;

  await db.$transaction(async (tx) => {
    // Upsert skills and link to user
    for (const skillName of skills) {
      const skill = await tx.skill.upsert({
        where: { name: skillName },
        create: { name: skillName },
        update: {},
      });

      await tx.userSkill.upsert({
        where: {
          userId_skillId: { userId: session.user.id, skillId: skill.id },
        },
        create: { userId: session.user.id, skillId: skill.id },
        update: {},
      });
    }

    // Upsert goals
    for (const goal of goals) {
      await tx.userGoal.upsert({
        where: { userId_goal: { userId: session.user.id, goal } },
        create: { userId: session.user.id, goal },
        update: {},
      });
    }

    // Update user fields and mark onboarding complete
    await tx.user.update({
      where: { id: session.user.id },
      data: { experience, timezone, contactInfo, onboardingCompleted: true },
    });
  });

  await enqueueMatchScoreJob(session.user.id);

  return { success: true };
}
