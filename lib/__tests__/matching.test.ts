import { describe, expect, it } from 'vitest';

import { computeMatchScore } from '@/lib/matching';

type UserForMatching = Parameters<typeof computeMatchScore>[0];

function makeUser(overrides: Partial<UserForMatching> = {}): UserForMatching {
  return {
    skills: [],
    goals: [],
    timezone: 'UTC',
    experience: 'MID',
    ...overrides,
  };
}

function skill(id: string) {
  return { userId: 'u', skillId: id } as UserForMatching['skills'][number];
}

function goal(
  g:
    | 'LEARNING_TOGETHER'
    | 'ACCOUNTABILITY'
    | 'PAIR_PROGRAMMING'
    | 'CODE_REVIEWS',
) {
  return { userId: 'u', goal: g } as UserForMatching['goals'][number];
}

describe('computeMatchScore', () => {
  // ── Score range ──────────────────────────────────────────────

  it('returns 0 for users with nothing in common and max timezone diff', () => {
    const viewer = makeUser({
      timezone: 'Pacific/Auckland',
      experience: 'JUNIOR',
    }); // UTC+12
    const candidate = makeUser({
      timezone: 'Pacific/Honolulu',
      experience: 'SENIOR',
    }); // UTC-10
    // no skills, no goals, 22h tz diff → 0, JUNIOR vs SENIOR (diff=2) → 0
    expect(computeMatchScore(viewer, candidate)).toBe(0);
  });

  it('returns 100 for identical users in the same timezone', () => {
    const shared = {
      skills: [skill('ts'), skill('react')],
      goals: [goal('PAIR_PROGRAMMING'), goal('CODE_REVIEWS')],
      timezone: 'Europe/Kyiv',
      experience: 'SENIOR' as const,
    };
    expect(computeMatchScore(makeUser(shared), makeUser(shared))).toBe(100);
  });

  // ── Skill overlap (up to 35 pts) ────────────────────────────

  it('gives 35 points for full skill overlap', () => {
    const viewer = makeUser({ skills: [skill('ts'), skill('go')] });
    const candidate = makeUser({
      skills: [skill('ts'), skill('go'), skill('rust')],
    });
    // min(2,3)=2, 2/2 → 35, tz 25, exp 15 → total 75
    expect(computeMatchScore(viewer, candidate)).toBe(75);
  });

  it('gives partial points for half skill overlap', () => {
    const viewer = makeUser({ skills: [skill('ts'), skill('go')] });
    const candidate = makeUser({ skills: [skill('ts'), skill('rust')] });
    // min(2,2)=2, 1/2 * 35 = 17.5, tz 25, exp 15 → 58
    expect(computeMatchScore(viewer, candidate)).toBe(58);
  });

  it('gives 0 skill points when no skills overlap', () => {
    const viewer = makeUser({ skills: [skill('ts')] });
    const candidate = makeUser({ skills: [skill('go')] });
    // 0 skill, tz 25, exp 15 → 40
    expect(computeMatchScore(viewer, candidate)).toBe(40);
  });

  it('gives 0 skill points when viewer has no skills', () => {
    const viewer = makeUser({ skills: [] });
    const candidate = makeUser({ skills: [skill('ts')] });
    // tz 25, exp 15 → 40
    expect(computeMatchScore(viewer, candidate)).toBe(40);
  });

  // ── Goal overlap (up to 25 pts) ─────────────────────────────

  it('gives 25 points for full goal overlap', () => {
    const viewer = makeUser({
      goals: [goal('PAIR_PROGRAMMING'), goal('ACCOUNTABILITY')],
    });
    const candidate = makeUser({
      goals: [goal('PAIR_PROGRAMMING'), goal('ACCOUNTABILITY')],
    });
    // goals 25, tz 25, exp 15 → 65
    expect(computeMatchScore(viewer, candidate)).toBe(65);
  });

  it('gives partial goal points for partial overlap', () => {
    const viewer = makeUser({
      goals: [
        goal('PAIR_PROGRAMMING'),
        goal('ACCOUNTABILITY'),
        goal('CODE_REVIEWS'),
      ],
    });
    const candidate = makeUser({ goals: [goal('PAIR_PROGRAMMING')] });
    // 1/3 * 25 → ~8.33, tz 25, exp 15 → 48
    expect(computeMatchScore(viewer, candidate)).toBe(48);
  });

  it('gives 0 goal points when viewer has no goals', () => {
    const viewer = makeUser({ goals: [] });
    const candidate = makeUser({ goals: [goal('PAIR_PROGRAMMING')] });
    // tz 25, exp 15 → 40
    expect(computeMatchScore(viewer, candidate)).toBe(40);
  });

  // ── Timezone compatibility (up to 25 pts) ───────────────────

  it('gives 25 points for same timezone', () => {
    const viewer = makeUser({ timezone: 'Europe/Kyiv' });
    const candidate = makeUser({ timezone: 'Europe/Kyiv' });
    // tz 25, exp 15 → 40
    expect(computeMatchScore(viewer, candidate)).toBe(40);
  });

  it('gives 25 points for timezones with same offset', () => {
    const viewer = makeUser({ timezone: 'Europe/Helsinki' }); // UTC+2
    const candidate = makeUser({ timezone: 'Europe/Kyiv' }); // UTC+2
    expect(computeMatchScore(viewer, candidate)).toBe(40);
  });

  it('reduces timezone score as offset difference grows', () => {
    const viewer = makeUser({ timezone: 'UTC' });
    const candidate6h = makeUser({ timezone: 'America/Chicago' }); // UTC-6
    const candidate12h = makeUser({ timezone: 'Pacific/Auckland' }); // UTC+12

    const score6h = computeMatchScore(viewer, candidate6h);
    const score12h = computeMatchScore(viewer, candidate12h);

    expect(score6h).toBeGreaterThan(score12h);
  });

  it('gives 0 timezone points for 12h difference', () => {
    const viewer = makeUser({ timezone: 'UTC', experience: 'JUNIOR' });
    const candidate = makeUser({
      timezone: 'Pacific/Auckland',
      experience: 'SENIOR',
    });
    // tz 0, exp 0 (JUNIOR vs SENIOR, diff=2) → 0
    expect(computeMatchScore(viewer, candidate)).toBe(0);
  });

  // ── Experience parity (up to 15 pts) ────────────────────────

  it('gives 15 points for same experience level', () => {
    const viewer = makeUser({ experience: 'SENIOR' });
    const candidate = makeUser({ experience: 'SENIOR' });
    // tz 25, exp 15 → 40
    expect(computeMatchScore(viewer, candidate)).toBe(40);
  });

  it('gives 7 points for adjacent experience levels', () => {
    const viewer = makeUser({ experience: 'JUNIOR' });
    const candidate = makeUser({ experience: 'MID' });
    // tz 25, exp 7 → 32
    expect(computeMatchScore(viewer, candidate)).toBe(32);
  });

  it('gives 7 points for MID vs SENIOR', () => {
    const viewer = makeUser({ experience: 'MID' });
    const candidate = makeUser({ experience: 'SENIOR' });
    expect(computeMatchScore(viewer, candidate)).toBe(32);
  });

  it('gives 0 points for JUNIOR vs SENIOR (2 levels apart)', () => {
    const viewer = makeUser({ experience: 'JUNIOR' });
    const candidate = makeUser({ experience: 'SENIOR' });
    // tz 25, exp 0 → 25
    expect(computeMatchScore(viewer, candidate)).toBe(25);
  });

  // ── Combined scenarios ──────────────────────────────────────

  it('computes correct composite score', () => {
    const viewer = makeUser({
      skills: [skill('ts'), skill('react'), skill('node'), skill('go')],
      goals: [goal('PAIR_PROGRAMMING'), goal('ACCOUNTABILITY')],
      timezone: 'Europe/Kyiv',
      experience: 'MID',
    });
    const candidate = makeUser({
      skills: [skill('ts'), skill('react')],
      goals: [goal('PAIR_PROGRAMMING'), goal('LEARNING_TOGETHER')],
      timezone: 'Europe/London', // ~2h diff from Kyiv
      experience: 'SENIOR',
    });

    const score = computeMatchScore(viewer, candidate);

    // skills: min(4,2)=2, 2/2 → 35
    // goals: 1/2 → 12.5
    // tz: ~2h diff → ~21
    // exp: MID vs SENIOR (adjacent) → 7
    // total ≈ 76
    expect(score).toBeGreaterThanOrEqual(70);
    expect(score).toBeLessThanOrEqual(80);
  });

  it('does not penalize viewer with a large skill set when candidate covers all their own skills', () => {
    const viewerSkills = Array.from({ length: 20 }, (_, i) => skill(`s${i}`));
    const candidateSkills = viewerSkills.slice(0, 5);
    const viewer = makeUser({ skills: viewerSkills });
    const candidate = makeUser({ skills: candidateSkills });
    // min=5, 5/5 → 35 + tz 25 + exp 15 = 75
    expect(computeMatchScore(viewer, candidate)).toBe(75);
  });

  it('uses smaller set as denominator for partial overlap', () => {
    const viewerSkills = Array.from({ length: 10 }, (_, i) => skill(`v${i}`));
    const candidateSkills = [
      skill('c0'),
      skill('c1'),
      skill('c2'),
      skill('c3'),
      skill('c4'),
    ];
    const viewer = makeUser({
      skills: [...viewerSkills, skill('c0'), skill('c1')],
    });
    const candidate = makeUser({ skills: candidateSkills });
    // min=5, 2/5 * 35 = 14, tz 25, exp 15 → 54
    expect(computeMatchScore(viewer, candidate)).toBe(54);
  });

  it('score is always an integer', () => {
    const viewer = makeUser({
      skills: [skill('a'), skill('b'), skill('c')],
      goals: [
        goal('PAIR_PROGRAMMING'),
        goal('ACCOUNTABILITY'),
        goal('CODE_REVIEWS'),
      ],
      timezone: 'America/New_York',
      experience: 'JUNIOR',
    });
    const candidate = makeUser({
      skills: [skill('a')],
      goals: [goal('CODE_REVIEWS')],
      timezone: 'Asia/Tokyo',
      experience: 'MID',
    });

    const score = computeMatchScore(viewer, candidate);
    expect(Number.isInteger(score)).toBe(true);
  });
});
