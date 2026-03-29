'use server';

import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { activePartnershipFilter, computeStreak } from '@/lib/partnerships';

import type { MyPartnersData, PartnerCardData } from '@/types';

export async function getMyPartners(): Promise<MyPartnersData> {
  const session = await auth();
  if (!session?.user?.id) return { partners: [], maxPartners: 2 };

  const userId = session.user.id;

  const [viewer, partnerships] = await Promise.all([
    db.user.findUnique({
      where: { id: userId },
      select: { maxPartners: true },
    }),
    db.partnership.findMany({
      where: activePartnershipFilter(userId),
      include: {
        user1: { include: { skills: { include: { skill: true } } } },
        user2: { include: { skills: { include: { skill: true } } } },
        sessions: { select: { createdAt: true } },
      },
    }),
  ]);

  if (!viewer) return { partners: [], maxPartners: 2 };

  const partnerIds = partnerships.map((p) =>
    p.user1Id === userId ? p.user2Id : p.user1Id,
  );

  const scoreRows = await db.matchScore.findMany({
    where: {
      OR: [
        { user1Id: userId, user2Id: { in: partnerIds } },
        { user2Id: userId, user1Id: { in: partnerIds } },
      ],
    },
    select: { user1Id: true, user2Id: true, score: true },
  });

  const scoreMap = new Map(
    scoreRows.map((s) => [`${s.user1Id}:${s.user2Id}`, s.score]),
  );

  const partners: PartnerCardData[] = partnerships
    .map((p) => {
      const partner = p.user1Id === userId ? p.user2 : p.user1;
      const partnerId = p.user1Id === userId ? p.user2Id : p.user1Id;
      const [u1, u2] = [userId, partnerId].sort();
      const matchScore = scoreMap.get(`${u1}:${u2}`) ?? 0;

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

  return { partners, maxPartners: viewer.maxPartners };
}
