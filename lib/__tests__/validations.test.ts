import { describe, expect, it } from 'vitest';

import { matchFiltersSchema } from '@/lib/validations/filters';
import { onboardingSchema } from '@/lib/validations/onboarding';
import { profileSchema } from '@/lib/validations/profile';
import { sessionSchema } from '@/lib/validations/session';

// ─── sessionSchema ────────────────────────────────────────────────────────────

describe('sessionSchema', () => {
  const valid = {
    partnershipId: 'abc123',
    type: 'PAIR_PROGRAMMING' as const,
    durationMins: 60 as const,
  };

  it('accepts a minimal valid session', () => {
    expect(sessionSchema.safeParse(valid).success).toBe(true);
  });

  it('accepts optional description and rating', () => {
    const result = sessionSchema.safeParse({
      ...valid,
      description: 'We worked on the auth flow',
      rating: 4,
    });
    expect(result.success).toBe(true);
  });

  it('rejects empty partnershipId', () => {
    const result = sessionSchema.safeParse({ ...valid, partnershipId: '' });
    expect(result.success).toBe(false);
  });

  it('rejects invalid session type', () => {
    const result = sessionSchema.safeParse({ ...valid, type: 'STANDUP' });
    expect(result.success).toBe(false);
  });

  it('rejects duration not in allowed set', () => {
    const result = sessionSchema.safeParse({ ...valid, durationMins: 20 });
    expect(result.success).toBe(false);
  });

  it('rejects description over 500 chars', () => {
    const result = sessionSchema.safeParse({
      ...valid,
      description: 'x'.repeat(501),
    });
    expect(result.success).toBe(false);
  });

  it('rejects rating below 1', () => {
    const result = sessionSchema.safeParse({ ...valid, rating: 0 });
    expect(result.success).toBe(false);
  });

  it('rejects rating above 5', () => {
    const result = sessionSchema.safeParse({ ...valid, rating: 6 });
    expect(result.success).toBe(false);
  });

  it('rejects non-integer rating', () => {
    const result = sessionSchema.safeParse({ ...valid, rating: 3.5 });
    expect(result.success).toBe(false);
  });
});

// ─── profileSchema ────────────────────────────────────────────────────────────

describe('profileSchema', () => {
  const valid = {
    name: 'Alice',
    experience: 'MID' as const,
    skills: ['TypeScript'],
    goals: ['PAIR_PROGRAMMING' as const],
    timezone: 'UTC',
    isLooking: true,
  };

  it('accepts a minimal valid profile', () => {
    expect(profileSchema.safeParse(valid).success).toBe(true);
  });

  it('rejects empty name', () => {
    const result = profileSchema.safeParse({ ...valid, name: '' });
    expect(result.success).toBe(false);
  });

  it('rejects name over 100 chars', () => {
    const result = profileSchema.safeParse({
      ...valid,
      name: 'x'.repeat(101),
    });
    expect(result.success).toBe(false);
  });

  it('rejects invalid experience level', () => {
    const result = profileSchema.safeParse({ ...valid, experience: 'STAFF' });
    expect(result.success).toBe(false);
  });

  it('rejects empty skills array', () => {
    const result = profileSchema.safeParse({ ...valid, skills: [] });
    expect(result.success).toBe(false);
  });

  it('rejects empty goals array', () => {
    const result = profileSchema.safeParse({ ...valid, goals: [] });
    expect(result.success).toBe(false);
  });

  it('rejects invalid goal value', () => {
    const result = profileSchema.safeParse({
      ...valid,
      goals: ['WORLD_DOMINATION'],
    });
    expect(result.success).toBe(false);
  });

  it('rejects empty timezone', () => {
    const result = profileSchema.safeParse({ ...valid, timezone: '' });
    expect(result.success).toBe(false);
  });

  it('rejects bio over 500 chars', () => {
    const result = profileSchema.safeParse({
      ...valid,
      bio: 'x'.repeat(501),
    });
    expect(result.success).toBe(false);
  });

  it('rejects contactInfo over 200 chars', () => {
    const result = profileSchema.safeParse({
      ...valid,
      contactInfo: 'x'.repeat(201),
    });
    expect(result.success).toBe(false);
  });
});

// ─── matchFiltersSchema ───────────────────────────────────────────────────────

describe('matchFiltersSchema', () => {
  it('applies defaults when called with empty object', () => {
    const result = matchFiltersSchema.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.experience).toBe('ALL');
      expect(result.data.timezone).toBe('ALL');
      expect(result.data.goal).toBe('ALL');
    }
  });

  it('accepts a fully specified valid filter', () => {
    const result = matchFiltersSchema.safeParse({
      experience: 'SENIOR',
      timezone: 'America/New_York',
      goal: 'CODE_REVIEWS',
    });
    expect(result.success).toBe(true);
  });

  it('rejects an invalid experience value', () => {
    const result = matchFiltersSchema.safeParse({ experience: 'PRINCIPAL' });
    expect(result.success).toBe(false);
  });

  it('rejects an invalid goal value', () => {
    const result = matchFiltersSchema.safeParse({ goal: 'CHATTING' });
    expect(result.success).toBe(false);
  });
});

// ─── onboardingSchema ─────────────────────────────────────────────────────────

describe('onboardingSchema', () => {
  const valid = {
    name: 'Alice',
    skills: ['TypeScript'],
    goals: ['ACCOUNTABILITY' as const],
    experience: 'JUNIOR' as const,
    timezone: 'Europe/London',
    contactInfo: '@alice',
  };

  it('accepts a valid onboarding payload', () => {
    expect(onboardingSchema.safeParse(valid).success).toBe(true);
  });

  it('rejects empty skills array', () => {
    const result = onboardingSchema.safeParse({ ...valid, skills: [] });
    expect(result.success).toBe(false);
  });

  it('rejects empty goals array', () => {
    const result = onboardingSchema.safeParse({ ...valid, goals: [] });
    expect(result.success).toBe(false);
  });

  it('rejects invalid experience level', () => {
    const result = onboardingSchema.safeParse({
      ...valid,
      experience: 'INTERN',
    });
    expect(result.success).toBe(false);
  });

  it('rejects empty timezone', () => {
    const result = onboardingSchema.safeParse({ ...valid, timezone: '' });
    expect(result.success).toBe(false);
  });

  it('rejects empty contactInfo', () => {
    const result = onboardingSchema.safeParse({ ...valid, contactInfo: '' });
    expect(result.success).toBe(false);
  });
});
