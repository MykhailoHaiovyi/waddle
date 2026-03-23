import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// ─── Mocks ────────────────────────────────────────────────────────────────────

// Prevent db import chain from loading
vi.mock('@/lib/db', () => ({ db: {} }));

let mockRequestCount = 0;
let mockPendingItems: unknown[] = [];

vi.mock('@/hooks/use-requests', () => ({
  useRequestCount: () => ({ data: mockRequestCount }),
}));

vi.mock('@/hooks/use-sessions', () => ({
  usePendingConfirmations: () => ({ data: mockPendingItems }),
}));

// ─── Import after mocks ───────────────────────────────────────────────────────

import { useNavBadges } from '@/hooks/use-nav-badges';

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('useNavBadges', () => {
  beforeEach(() => {
    mockRequestCount = 0;
    mockPendingItems = [];
  });

  it('returns 0 for all badges when there is no data', () => {
    const { result } = renderHook(() => useNavBadges());
    expect(result.current).toEqual({ discover: 0, sessions: 0 });
  });

  it('maps requestCount to the discover badge', () => {
    mockRequestCount = 3;
    const { result } = renderHook(() => useNavBadges());
    expect(result.current.discover).toBe(3);
  });

  it('maps pending confirmations length to the sessions badge', () => {
    mockPendingItems = [{}, {}, {}];
    const { result } = renderHook(() => useNavBadges());
    expect(result.current.sessions).toBe(3);
  });

  it('returns both counts independently', () => {
    mockRequestCount = 5;
    mockPendingItems = [{}];
    const { result } = renderHook(() => useNavBadges());
    expect(result.current).toEqual({ discover: 5, sessions: 1 });
  });

  it('returns 0 for sessions when pending list is empty', () => {
    mockRequestCount = 2;
    mockPendingItems = [];
    const { result } = renderHook(() => useNavBadges());
    expect(result.current.sessions).toBe(0);
  });
});
