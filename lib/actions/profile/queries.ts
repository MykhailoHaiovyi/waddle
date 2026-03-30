'use server';

import { auth } from '@/lib/auth';
import { db } from '@/lib/db';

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
      email: true,
      isLooking: true,
      emailNotifications: true,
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
