import { describe, expect, it } from 'vitest';

import { initials } from '@/lib/utils';

// formatRelativeTime depends on the current time via Luxon's toRelative(),
// so we test structural correctness rather than exact strings.
import { formatRelativeTime } from '@/lib/utils';

describe('initials', () => {
  it('returns first letter of a single name', () => {
    expect(initials('Alice')).toBe('A');
  });

  it('returns first letters of two names', () => {
    expect(initials('Alice Bob')).toBe('AB');
  });

  it('caps at 2 characters for three-word names', () => {
    expect(initials('Alice Bob Carol')).toBe('AB');
  });

  it('uppercases letters', () => {
    expect(initials('alice bob')).toBe('AB');
  });

  it('returns ? for null', () => {
    expect(initials(null)).toBe('?');
  });

  it('returns ? for undefined', () => {
    expect(initials(undefined)).toBe('?');
  });

  it('returns ? for empty string', () => {
    expect(initials('')).toBe('?');
  });

  it('ignores extra whitespace between words', () => {
    expect(initials('Alice  Bob')).toBe('AB');
  });
});

describe('formatRelativeTime', () => {
  it('returns a non-empty string for a recent UTC ISO timestamp', () => {
    const recent = new Date(Date.now() - 60_000).toISOString(); // 1 min ago
    const result = formatRelativeTime(recent);
    expect(typeof result).toBe('string');
    expect(result.length).toBeGreaterThan(0);
  });

  it('handles timestamps without timezone offset by treating them as UTC', () => {
    // Strip the Z so the input has no timezone marker
    const noTz = new Date(Date.now() - 60_000).toISOString().replace('Z', '');
    const withTz = new Date(Date.now() - 60_000).toISOString();
    expect(formatRelativeTime(noTz)).toBe(formatRelativeTime(withTz));
  });

  it('returns a string for an old timestamp', () => {
    const old = '2020-01-01T00:00:00Z';
    const result = formatRelativeTime(old);
    expect(typeof result).toBe('string');
    expect(result.length).toBeGreaterThan(0);
  });
});
