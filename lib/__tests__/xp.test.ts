import { describe, expect, it } from 'vitest';

import { XP_PER_LEVEL, xpToLevel, xpToProgress } from '@/lib/constants/xp';

describe('xpToLevel', () => {
  it('returns level 1 at 0 XP', () => {
    expect(xpToLevel(0)).toBe(1);
  });

  it('returns level 1 just below the first threshold', () => {
    expect(xpToLevel(XP_PER_LEVEL - 1)).toBe(1);
  });

  it('returns level 2 at exactly the first threshold', () => {
    expect(xpToLevel(XP_PER_LEVEL)).toBe(2);
  });

  it('returns level 2 one above the threshold', () => {
    expect(xpToLevel(XP_PER_LEVEL + 1)).toBe(2);
  });

  it('returns level 5 at 4× threshold', () => {
    expect(xpToLevel(XP_PER_LEVEL * 4)).toBe(5);
  });

  it('returns level 10 at 9× threshold', () => {
    expect(xpToLevel(XP_PER_LEVEL * 9)).toBe(10);
  });
});

describe('xpToProgress', () => {
  it('returns 0 at the start of a level', () => {
    expect(xpToProgress(0)).toBe(0);
    expect(xpToProgress(XP_PER_LEVEL)).toBe(0);
  });

  it('returns 0.5 at the midpoint of a level', () => {
    expect(xpToProgress(XP_PER_LEVEL / 2)).toBe(0.5);
  });

  it('returns a value close to 1 just before the next level', () => {
    expect(xpToProgress(XP_PER_LEVEL - 1)).toBeCloseTo(1, 2);
  });

  it('result is always between 0 and 1', () => {
    for (const xp of [0, 500, 999, 1000, 1500, 9999]) {
      const p = xpToProgress(xp);
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThan(1);
    }
  });
});
