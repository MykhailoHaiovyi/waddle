import { ExperienceLevel } from '@prisma/client';

import { BADGES, TECH_SKILLS } from '@/lib/constants';
import { db } from '@/lib/db';

async function main() {
  // 1. Upsert skills — source of truth is TECH_SKILLS in lib/constants.ts
  const skills = await Promise.all(
    TECH_SKILLS.map((name) =>
      db.skill.upsert({ where: { name }, update: {}, create: { name } }),
    ),
  );

  await Promise.all(
    BADGES.map((badge) =>
      db.badge.upsert({
        where: { slug: badge.slug },
        update: {},
        create: badge,
      }),
    ),
  );

  if (process.env.NODE_ENV !== 'production') {
    // 2. Create test users
    const alice = await db.user.upsert({
      where: { email: 'alice@test.local' },
      update: {},
      create: {
        name: 'Alice Dev',
        email: 'alice@test.local',
        timezone: 'Europe/Kyiv',
        experience: ExperienceLevel.MID,
        isLooking: true,
        onboardingCompleted: true,
        skills: {
          create: [
            { skillId: skills[0].id }, // React
            { skillId: skills[1].id }, // TypeScript
            { skillId: skills[2].id }, // Node.js
          ],
        },
        goals: {
          create: [{ goal: 'PAIR_PROGRAMMING' }, { goal: 'CODE_REVIEWS' }],
        },
      },
    });
    const bob = await db.user.upsert({
      where: { email: 'bob@test.local' },
      update: {},
      create: {
        name: 'Bob Coder',
        email: 'bob@test.local',
        timezone: 'Europe/London', // +1–2h from Kyiv → high timezone score
        experience: ExperienceLevel.JUNIOR,
        isLooking: true,
        onboardingCompleted: true,
        skills: {
          create: [
            { skillId: skills[0].id }, // React  ← shared with Alice
            { skillId: skills[1].id }, // TypeScript ← shared
            { skillId: skills[3].id }, // Python
          ],
        },
        goals: {
          create: [{ goal: 'PAIR_PROGRAMMING' }, { goal: 'LEARNING_TOGETHER' }],
        },
      },
    });
    console.log('Seeded:', alice.email, bob.email);
  }

  // Backfill: enqueue MatchScoreJob for all users who completed onboarding
  const users = await db.user.findMany({
    where: { onboardingCompleted: true },
    select: { id: true },
  });
  await db.matchScoreJob.createMany({
    data: users.map((u) => ({ userId: u.id })),
    skipDuplicates: true,
  });
  console.log(`Enqueued MatchScoreJob for ${users.length} users`);
}

main()
  .then(() => db.$disconnect())
  .catch((e) => {
    console.error(e);
    db.$disconnect();
    process.exit(1);
  });
