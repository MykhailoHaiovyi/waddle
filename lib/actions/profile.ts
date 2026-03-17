'use server';

import { awardBadgesForUser } from '@/lib/actions/achievements';
import { syncIsLooking } from '@/lib/actions/partner-request';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import type { ProfileData } from '@/lib/validations/profile';
import { profileSchema } from '@/lib/validations/profile';

export async function getProfile() {
  const session = await auth();
  if (!session?.user?.id) return null;

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      image: true,
      bio: true,
      experience: true,
      timezone: true,
      contactInfo: true,
      isLooking: true,
      xp: true,
      maxPartners: true,
      skills: { select: { skill: { select: { name: true } } } },
      goals: { select: { goal: true } },
      accounts: {
        select: { provider: true, providerAccountId: true },
        take: 1,
      },
      _count: {
        select: {
          partnerships1: { where: { status: 'ACTIVE' } },
          partnerships2: { where: { status: 'ACTIVE' } },
        },
      },
    },
  });

  if (!user) return null;

  const { _count, ...rest } = user;
  return {
    ...rest,
    activePartnersCount: _count.partnerships1 + _count.partnerships2,
  };
}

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

    const existingSkills = await tx.skill.findMany({
      where: { name: { in: skills } },
    });
    const existingNames = new Set(existingSkills.map((s) => s.name));
    const missingNames = skills.filter((n) => !existingNames.has(n));
    if (missingNames.length > 0) {
      await tx.skill.createMany({
        data: missingNames.map((name) => ({ name })),
        skipDuplicates: true,
      });
    }
    const allSkills = await tx.skill.findMany({
      where: { name: { in: skills } },
    });
    await tx.userSkill.createMany({
      data: allSkills.map((s) => ({ userId: session.user.id, skillId: s.id })),
      skipDuplicates: true,
    });

    // Delete existing goals and re-create
    await tx.userGoal.deleteMany({ where: { userId: session.user.id } });

    await tx.userGoal.createMany({
      data: goals.map((goal) => ({ userId: session.user.id, goal })),
    });
  });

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

  return { success: true };
}

export async function deleteAccount() {
  const session = await auth();

  if (!session?.user?.id) {
    return { error: 'Unauthorized' };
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

  return { success: true };
}
