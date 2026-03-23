import { randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
export const db = new PrismaClient({ adapter });

// ─── Seed users ───────────────────────────────────────────────────────────────

export async function getSeedUser(email: string) {
  const user = await db.user.findUnique({ where: { email } });
  if (!user) {
    throw new Error(`Seed user ${email} not found. Run: pnpm db:seed`);
  }
  return user;
}

// ─── Sessions ─────────────────────────────────────────────────────────────────

export async function createSession(userId: string) {
  const sessionToken = randomUUID();
  const expires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h
  await db.session.create({ data: { sessionToken, userId, expires } });
  return sessionToken;
}

export async function deleteSession(sessionToken: string) {
  await db.session.deleteMany({ where: { sessionToken } });
}

// ─── Ephemeral users ──────────────────────────────────────────────────────────

export async function createEphemeralUser(
  overrides: Partial<{ name: string; onboardingCompleted: boolean }> = {},
) {
  return db.user.create({
    data: {
      email: `e2e-test-${randomUUID()}@test.local`,
      name: overrides.name ?? 'E2E Test User',
      onboardingCompleted: overrides.onboardingCompleted ?? false,
    },
  });
}

export async function deleteUser(userId: string) {
  await db.user.delete({ where: { id: userId } });
}

// ─── Partnerships ─────────────────────────────────────────────────────────────

/** Enforces the `@@unique([user1Id, user2Id])` ordering constraint. */
function orderedIds(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

export async function createPartnership(userAId: string, userBId: string) {
  const [user1Id, user2Id] = orderedIds(userAId, userBId);
  return db.partnership.create({ data: { user1Id, user2Id } });
}

export async function deletePartnership(id: string) {
  // PairSession has no onDelete:Cascade, so delete sessions first to avoid FK error.
  await db.pairSession.deleteMany({ where: { partnershipId: id } });
  await db.partnership.delete({ where: { id } });
}

// ─── Partner requests ─────────────────────────────────────────────────────────

export async function createPartnerRequest(senderId: string, receiverId: string) {
  return db.partnerRequest.create({ data: { senderId, receiverId } });
}

export async function deletePartnerRequest(id: string) {
  await db.partnerRequest.deleteMany({ where: { id } });
}

// ─── Pair sessions ────────────────────────────────────────────────────────────

export async function createPendingSession(partnershipId: string, loggedById: string) {
  return db.pairSession.create({
    data: {
      partnershipId,
      loggedById,
      type: 'PAIR_PROGRAMMING',
      durationMins: 60,
      xpEarned: 10,
      status: 'PENDING',
    },
  });
}

export async function deletePairSessions(partnershipId: string) {
  await db.pairSession.deleteMany({ where: { partnershipId } });
}

// ─── Notifications ────────────────────────────────────────────────────────────

export async function deleteNotifications(userId: string) {
  await db.notification.deleteMany({ where: { userId } });
}

// ─── Gamification reset ───────────────────────────────────────────────────────

/**
 * Resets all gamification state on a seed user back to baseline.
 * Call this in `finally` after any test that triggers `confirmSession` via the UI,
 * since `confirmSession` mutates xp, level, streak, longestStreak, lastActiveAt
 * and `awardBadgesForUser` may insert UserBadge rows — both persist across test runs.
 */
export async function resetUserGamification(userId: string) {
  await db.user.update({
    where: { id: userId },
    data: {
      xp: 0,
      level: 1,
      streak: 0,
      longestStreak: 0,
      lastActiveAt: null,
    },
  });
  await db.userBadge.deleteMany({ where: { userId } });
}
