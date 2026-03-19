'use server';

import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { activePartnershipFilter } from '@/lib/partnerships';

import type { ActivePartner } from '@/types/sessions';

export async function getActivePartners(): Promise<ActivePartner[]> {
  const session = await auth();
  if (!session?.user?.id) return [];

  const userId = session.user.id;

  const partnerships = await db.partnership.findMany({
    where: activePartnershipFilter(userId),
    include: {
      user1: { select: { id: true, name: true, image: true } },
      user2: { select: { id: true, name: true, image: true } },
    },
  });

  return partnerships.map((p) => {
    const partner = p.user1Id === userId ? p.user2 : p.user1;
    return {
      partnershipId: p.id,
      partnerId: partner.id,
      partnerName: partner.name ?? 'Unknown',
      partnerAvatar: partner.image,
    };
  });
}
