'use server';

import { after } from 'next/server';

import { awardBadgesForUser } from '@/lib/actions/achievements';
import { recalculateScoresForUser } from '@/lib/actions/match-scores';
import { syncIsLooking } from '@/lib/actions/partner-requests';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { activePartnershipFilter } from '@/lib/partnerships';
import type { Result } from '@/lib/types/result';
import { err, ok } from '@/lib/types/result';
import type { ProfileData } from '@/lib/validations/profile';
import { profileSchema } from '@/lib/validations/profile';

export async function updateProfile(data: ProfileData): Promise<Result<null>> {
  const session = await auth();

  if (!session?.user?.id) {
    return err('Unauthorized');
  }

  const parsed = profileSchema.safeParse(data);

  if (!parsed.success) {
    return err(parsed.error.issues[0]?.message ?? 'Invalid data');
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

  const me = session.user.id;

  // wasLooking and scoreFieldsChanged are read atomically with the write
  // to avoid a TOCTOU race with concurrent toggleLooking / syncIsLooking.
  let wasLooking = false;
  let scoreFieldsChanged = false;

  await db.$transaction(async (tx) => {
    const currentUser = await tx.user.findUnique({
      where: { id: me },
      select: {
        isLooking: true,
        experience: true,
        timezone: true,
        skills: { select: { skill: { select: { name: true } } } },
        goals: { select: { goal: true } },
      },
    });

    wasLooking = currentUser?.isLooking ?? false;
    const prevSkills = currentUser?.skills.map((s) => s.skill.name) ?? [];
    const prevGoals = currentUser?.goals.map((g) => g.goal as string) ?? [];
    scoreFieldsChanged =
      experience !== currentUser?.experience ||
      timezone !== currentUser?.timezone ||
      skills.length !== prevSkills.length ||
      skills.some((s) => !prevSkills.includes(s)) ||
      goals.length !== prevGoals.length ||
      goals.some((g) => !prevGoals.includes(g));

    // Update user fields
    await tx.user.update({
      where: { id: me },
      data: { name, bio, experience, timezone, contactInfo, isLooking },
    });

    // Delete existing skills and re-create
    await tx.userSkill.deleteMany({ where: { userId: me } });

    const existingSkills = await tx.skill.findMany({
      where: { name: { in: skills } },
    });
    const existingNames = new Set(existingSkills.map((s) => s.name));
    const missingNames = skills.filter((n) => !existingNames.has(n));
    if (missingNames.length > 0) {
      await tx.skill.createMany({
        data: missingNames.map((skillName) => ({ name: skillName })),
        skipDuplicates: true,
      });
    }
    const allSkills = await tx.skill.findMany({
      where: { name: { in: skills } },
    });
    await tx.userSkill.createMany({
      data: allSkills.map((s) => ({ userId: me, skillId: s.id })),
      skipDuplicates: true,
    });

    // Delete existing goals and re-create
    await tx.userGoal.deleteMany({ where: { userId: me } });

    await tx.userGoal.createMany({
      data: goals.map((goal) => ({ userId: me, goal })),
    });
  });

  if (isLooking && !wasLooking) {
    // Synchronous: user explicitly turned on and expects immediate match results.
    await recalculateScoresForUser(me);
  } else if (!isLooking && wasLooking) {
    const activePartnerships = await db.partnership.findMany({
      where: activePartnershipFilter(me),
      select: { user1Id: true, user2Id: true },
    });
    const partnerIds = activePartnerships.map((p) =>
      p.user1Id === me ? p.user2Id : p.user1Id,
    );

    if (partnerIds.length > 0) {
      await db.matchScore.deleteMany({
        where: {
          OR: [
            { user1Id: me, user2Id: { notIn: partnerIds } },
            { user2Id: me, user1Id: { notIn: partnerIds } },
          ],
        },
      });
    } else {
      await db.matchScore.deleteMany({
        where: { OR: [{ user1Id: me }, { user2Id: me }] },
      });
    }
  } else if (isLooking && scoreFieldsChanged) {
    after(() => recalculateScoresForUser(me));
  }

  // ── Award complete-profile badge if applicable ─────────────
  void awardBadgesForUser(session.user.id, ['complete-profile'], {
    totalSessions: 0,
    sessionsByType: {},
    newStreak: 0,
    newLevel: 0,
    firstSessionCreatedAt: null,
    firstPartnershipStartedAt: null,
    activePartnershipCount: 0,
    hasCompleteBio:
      Boolean(bio?.trim()) &&
      Boolean(timezone?.trim()) &&
      Boolean(contactInfo?.trim()),
    skillCount: skills.length,
    goalCount: goals.length,
  });

  return ok(null);
}

export async function updateEmailNotifications(
  enabled: boolean,
): Promise<Result<{ emailNotifications: boolean }>> {
  const session = await auth();
  if (!session?.user?.id) return err('Unauthorized');

  await db.user.update({
    where: { id: session.user.id },
    data: { emailNotifications: enabled },
  });

  return ok({ emailNotifications: enabled });
}

export async function deleteAccount(): Promise<Result<null>> {
  const session = await auth();

  if (!session?.user?.id) {
    return err('Unauthorized');
  }

  const userId = session.user.id;

  // Collect ex-partner IDs before deletion so we can sync their isLooking after
  const partnerships = await db.partnership.findMany({
    where: { OR: [{ user1Id: userId }, { user2Id: userId }] },
    select: { id: true, user1Id: true, user2Id: true },
  });

  const exPartnerIds = partnerships.map((p) =>
    p.user1Id === userId ? p.user2Id : p.user1Id,
  );

  await db.$transaction(async (tx) => {
    const partnershipIds = partnerships.map((p) => p.id);

    // Delete pair sessions in those partnerships (no cascade on partnershipId)
    if (partnershipIds.length > 0) {
      await tx.pairSession.deleteMany({
        where: { partnershipId: { in: partnershipIds } },
      });
    }

    // Delete any remaining pair sessions logged by this user
    await tx.pairSession.deleteMany({ where: { loggedById: userId } });

    // Delete partnerships (no cascade on user1Id/user2Id)
    await tx.partnership.deleteMany({
      where: { OR: [{ user1Id: userId }, { user2Id: userId }] },
    });

    // Delete partner requests (no cascade on senderId/receiverId)
    await tx.partnerRequest.deleteMany({
      where: { OR: [{ senderId: userId }, { receiverId: userId }] },
    });

    // Delete user — cascades Account, Session, UserSkill, UserGoal, UserBadge, Notification
    await tx.user.delete({ where: { id: userId } });
  });

  // Re-enable isLooking for ex-partners who now have a free slot
  if (exPartnerIds.length > 0) {
    await Promise.all(exPartnerIds.map(syncIsLooking));
  }

  return ok(null);
}
