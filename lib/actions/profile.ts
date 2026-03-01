'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import type { ProfileData } from '@/lib/validations/profile';
import { profileSchema } from '@/lib/validations/profile';

export async function updateProfile(data: ProfileData) {
  const session = await auth();

  if (!session?.user?.id) {
    return { error: 'Unauthorized' };
  }

  const parsed = profileSchema.safeParse(data);

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid data' };
  }

  const {
    name,
    bio,
    experience,
    skills,
    goals,
    timezone,
    contactInfo,
    isLooking,
  } = parsed.data;

  await db.$transaction(async (tx) => {
    // Update user fields
    await tx.user.update({
      where: { id: session.user.id },
      data: { name, bio, experience, timezone, contactInfo, isLooking },
    });

    // Delete existing skills and re-create
    await tx.userSkill.deleteMany({ where: { userId: session.user.id } });

    for (const skillName of skills) {
      const skill = await tx.skill.upsert({
        where: { name: skillName },
        create: { name: skillName },
        update: {},
      });

      await tx.userSkill.create({
        data: { userId: session.user.id, skillId: skill.id },
      });
    }

    // Delete existing goals and re-create
    await tx.userGoal.deleteMany({ where: { userId: session.user.id } });

    for (const goal of goals) {
      await tx.userGoal.create({
        data: { userId: session.user.id, goal },
      });
    }
  });

  revalidatePath('/profile');

  return { success: true };
}
