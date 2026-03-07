import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { computeStreak } from '@/lib/partnerships';

// Pin "today" to 2025-06-15 UTC for all tests
const TODAY = '2025-06-15';

function day(isoDate: string): Date {
  return new Date(`${isoDate}T12:00:00Z`);
}

describe('computeStreak', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(`${TODAY}T12:00:00Z`));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns 0 for an empty session list', () => {
    expect(computeStreak([])).toBe(0);
  });

  it('returns 1 for a single session today', () => {
    expect(computeStreak([day(TODAY)])).toBe(1);
  });

  it('returns 1 for a single session yesterday when today has none', () => {
    expect(computeStreak([day('2025-06-14')])).toBe(1);
  });

  it('returns 0 when the only session is 2+ days ago', () => {
    expect(computeStreak([day('2025-06-13')])).toBe(0);
  });

  it('counts consecutive days including today', () => {
    const dates = [day('2025-06-15'), day('2025-06-14'), day('2025-06-13')];
    expect(computeStreak(dates)).toBe(3);
  });

  it('counts consecutive days starting from yesterday when today is missing', () => {
    const dates = [day('2025-06-14'), day('2025-06-13'), day('2025-06-12')];
    expect(computeStreak(dates)).toBe(3);
  });

  it('stops at a gap in the middle', () => {
    // today + 2 days ago — gap on yesterday stops the run after today
    const dates = [day('2025-06-15'), day('2025-06-13')];
    expect(computeStreak(dates)).toBe(1);
  });

  it('stops at a gap when today is missing', () => {
    // yesterday + 3 days ago — gap on 2 days ago stops after yesterday
    const dates = [day('2025-06-14'), day('2025-06-12')];
    expect(computeStreak(dates)).toBe(1);
  });

  it('deduplicates multiple sessions on the same day', () => {
    const dates = [
      new Date('2025-06-15T09:00:00Z'),
      new Date('2025-06-15T18:00:00Z'),
      new Date('2025-06-14T10:00:00Z'),
    ];
    expect(computeStreak(dates)).toBe(2);
  });

  it('handles a long unbroken streak', () => {
    const dates = Array.from({ length: 30 }, (_, i) => {
      const d = new Date('2025-06-15T12:00:00Z');
      d.setDate(d.getDate() - i);
      return d;
    });
    expect(computeStreak(dates)).toBe(30);
  });

  it('returns 0 when all sessions are in the future', () => {
    expect(computeStreak([day('2025-06-16'), day('2025-06-17')])).toBe(0);
  });
});
