'use server';

import { syncIsLooking } from '@/lib/actions/partner-request';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { computeMatchScore } from '@/lib/matching';
import { computeStreak } from '@/lib/partnerships';

import type { MyPartnersData, PartnerCardData } from '@/types';

export async function getMyPartners(): Promise<MyPartnersData> {
  const session = await auth();
  if (!session?.user?.id) return { partners: [], maxPartners: 2 };

  const userId = session.user.id;

  const [viewer, partnerships] = await Promise.all([
    db.user.findUnique({
      where: { id: userId },
      include: { skills: true, goals: true },
    }),
    db.partnership.findMany({
      where: {
        OR: [{ user1Id: userId }, { user2Id: userId }],
        endedAt: null,
      },
      include: {
        user1: {
          include: { skills: { include: { skill: true } }, goals: true },
        },
        user2: {
          include: { skills: { include: { skill: true } }, goals: true },
        },
        sessions: { select: { createdAt: true } },
      },
    }),
  ]);

  if (!viewer) return { partners: [], maxPartners: 2 };

  const partners: PartnerCardData[] = partnerships
    .map((p) => {
      const partner = p.user1Id === userId ? p.user2 : p.user1;
      const matchScore = computeMatchScore(
        {
          skills: viewer.skills,
          goals: viewer.goals,
          timezone: viewer.timezone ?? 'UTC',
          experience: viewer.experience,
        },
        {
          skills: partner.skills,
          goals: partner.goals,
          timezone: partner.timezone ?? 'UTC',
          experience: partner.experience,
        },
      );

      const sessionDates = p.sessions.map((s) => s.createdAt);
      const daysTogether = Math.floor(
        (Date.now() - p.startedAt.getTime()) / (1000 * 60 * 60 * 24),
      );

      return {
        partnershipId: p.id,
        partner: {
          id: partner.id,
          name: partner.name,
          avatar: partner.avatar ?? partner.image,
          timezone: partner.timezone,
          experience: partner.experience,
          bio: partner.bio,
          contactInfo: partner.contactInfo,
          skills: partner.skills.map((s) => s.skill.name),
          lastActiveAt: partner.lastActiveAt?.toISOString() ?? null,
        },
        sessionCount: sessionDates.length,
        daysTogether,
        streakCurrent: computeStreak(sessionDates),
        matchScore,
      };
    })
    .sort((a, b) => b.matchScore - a.matchScore);

  return JSON.parse(
    JSON.stringify({ partners, maxPartners: viewer.maxPartners }),
  ) as MyPartnersData;
}

export async function endPartnership(partnershipId: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: 'Unauthorized' };

  const userId = session.user.id;

  const partnership = await db.partnership.findUnique({
    where: { id: partnershipId },
  });

  if (
    !partnership ||
    (partnership.user1Id !== userId && partnership.user2Id !== userId)
  ) {
    return { error: 'Partnership not found' };
  }

  await db.partnership.update({
    where: { id: partnershipId },
    data: { endedAt: new Date() },
  });

  await Promise.all([
    syncIsLooking(partnership.user1Id),
    syncIsLooking(partnership.user2Id),
  ]);

  return { success: true };
}
