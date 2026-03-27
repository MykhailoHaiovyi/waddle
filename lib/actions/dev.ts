'use server';

import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { createNotification } from '@/lib/notifications';
import { calculateXpEarned } from '@/lib/sessions';

export async function simulatePartnerSession(): Promise<
  { ok: true } | { error: string }
> {
  if (process.env.NODE_ENV !== 'development') {
    return { error: 'Only available in development' };
  }

  const session = await auth();
  if (!session?.user?.id) return { error: 'Unauthorized' };

  const userId = session.user.id;

  const partnership = await db.partnership.findFirst({
    where: {
      status: 'ACTIVE',
      OR: [{ user1Id: userId }, { user2Id: userId }],
    },
    include: {
      user1: { select: { id: true, name: true } },
      user2: { select: { id: true, name: true } },
    },
  });

  if (!partnership) return { error: 'No active partnership found' };

  const partnerUser =
    partnership.user1Id === userId ? partnership.user2 : partnership.user1;
  const partnerId = partnerUser.id;
  const partnerName = partnerUser.name ?? 'Your partner';

  const SESSION_VARIANTS: {
    type: 'CHECKIN' | 'CODE_REVIEW' | 'LEARNING' | 'PAIR_PROGRAMMING';
    durationMins: number;
    description: string;
    notificationMessage: (name: string) => string;
  }[] = [
    {
      type: 'CHECKIN',
      durationMins: 15,
      description:
        'Quick daily sync — shared blockers, aligned on tasks for the day.',
      notificationMessage: (name) => `${name} logged a daily check-in with you`,
    },
    {
      type: 'CHECKIN',
      durationMins: 30,
      description:
        'Weekly progress review — discussed goals, wins, and what to improve next week.',
      notificationMessage: (name) =>
        `${name} logged a weekly check-in with you`,
    },
    {
      type: 'CODE_REVIEW',
      durationMins: 45,
      description:
        'Reviewed a PR together — caught a subtle race condition and improved error handling.',
      notificationMessage: (name) =>
        `${name} logged a code review session with you`,
    },
    {
      type: 'CODE_REVIEW',
      durationMins: 60,
      description:
        'Deep-dive code review on the auth module — refactored token refresh logic.',
      notificationMessage: (name) =>
        `${name} wants to confirm a code review session`,
    },
    {
      type: 'LEARNING',
      durationMins: 60,
      description:
        'Worked through a new TypeScript generics chapter together, built small exercises.',
      notificationMessage: (name) =>
        `${name} logged a learning session with you`,
    },
    {
      type: 'LEARNING',
      durationMins: 90,
      description:
        'Followed a system design tutorial — designed a URL shortener, discussed trade-offs.',
      notificationMessage: (name) =>
        `${name} wants to log a learning session with you`,
    },
    {
      type: 'PAIR_PROGRAMMING',
      durationMins: 90,
      description:
        'Built the notification polling hook together — driver/navigator rotation every 25 min.',
      notificationMessage: (name) =>
        `${name} logged a pair programming session with you`,
    },
    {
      type: 'PAIR_PROGRAMMING',
      durationMins: 120,
      description:
        'Tackled a tricky bug in the matching algorithm — fixed edge case with empty skill arrays.',
      notificationMessage: (name) =>
        `${name} wants to confirm a pair programming session`,
    },
  ];

  const variant =
    SESSION_VARIANTS[Math.floor(Math.random() * SESSION_VARIANTS.length)];
  const { type, durationMins, description } = variant;
  const xpEarned = calculateXpEarned(durationMins, type);

  const pairSession = await db.pairSession.create({
    data: {
      partnershipId: partnership.id,
      loggedById: partnerId,
      type,
      durationMins,
      description,
      xpEarned,
      status: 'PENDING',
    },
  });

  await createNotification(
    userId,
    'SESSION_CONFIRMATION_REQUEST',
    variant.notificationMessage(partnerName),
    pairSession.id,
  );

  return { ok: true };
}
