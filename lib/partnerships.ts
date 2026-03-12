// TODO: notify both users when a partnership is about to expire (e.g. 1 day before the 7-day inactivity threshold).
// This requires a scheduled job (e.g. Inngest, Trigger.dev) — there is no scheduler in the codebase yet.
// The job should query ACTIVE partnerships where the last session was 6 days ago and no session exists today,
// then create notifications for both users:
// db.notification.createMany({ data: [
//   { userId: partnership.user1Id, type: 'PARTNERSHIP_EXPIRING', message: 'Your partnership is about to expire! Log a session to keep it alive.' },
//   { userId: partnership.user2Id, type: 'PARTNERSHIP_EXPIRING', message: 'Your partnership is about to expire! Log a session to keep it alive.' },
// ]});
// Note: 'PARTNERSHIP_EXPIRING' must be added to NotificationType in types/index.ts and prisma/schema.prisma

/**
 * Returns a Prisma `where` fragment that matches ACTIVE partnerships for
 * a given user while lazily excluding stale ones (no session in 7 days).
 */
export function activePartnershipFilter(userId: string) {
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  return {
    status: 'ACTIVE' as const,
    OR: [{ user1Id: userId }, { user2Id: userId }],
    NOT: {
      AND: [
        { startedAt: { lte: sevenDaysAgo } },
        { sessions: { none: { createdAt: { gte: sevenDaysAgo } } } },
      ],
    },
  };
}

/**
 * Counts consecutive days with at least one session, going back from today.
 * If today has no session we continue looking backwards (today may not be over yet).
 * Stops at the first day with no session after the initial check.
 */
export function computeStreak(sessionDates: Date[]): number {
  if (sessionDates.length === 0) return 0;

  const dateSet = new Set(
    sessionDates.map((d) => d.toISOString().slice(0, 10)),
  );

  let streak = 0;
  const today = new Date();

  for (let i = 0; i < 365; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    if (dateSet.has(d.toISOString().slice(0, 10))) {
      streak++;
    } else if (i > 0) {
      break;
    }
  }

  return streak;
}
