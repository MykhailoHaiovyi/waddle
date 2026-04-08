import type { ReactNode } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// ─── Hoisted spy functions ────────────────────────────────────────────────────
// vi.hoisted() runs before vi.mock() factories, so these refs are safe to use inside them.

const {
  mockSubscribeRealtime,
  mockUnsubscribeRealtime,
  mockSetOptimisticAllRead,
} = vi.hoisted(() => ({
  mockSubscribeRealtime: vi.fn().mockResolvedValue(undefined),
  mockUnsubscribeRealtime: vi.fn(),
  mockSetOptimisticAllRead: vi.fn(),
}));

// ─── Mocks ────────────────────────────────────────────────────────────────────

let mockUserId: string | undefined;
let mockToken: string | undefined;

vi.mock('next-auth/react', () => ({
  useSession: () => ({
    data: mockUserId
      ? { user: { id: mockUserId, supabaseAccessToken: mockToken } }
      : null,
  }),
}));

vi.mock('@/store/notification-store', () => {
  const store = {
    subscribeRealtime: mockSubscribeRealtime,
    unsubscribeRealtime: mockUnsubscribeRealtime,
    setOptimisticAllRead: mockSetOptimisticAllRead,
  };
  return {
    useNotificationStore: (selector: (s: typeof store) => unknown) =>
      selector(store),
  };
});

vi.mock('@/lib/invalidation-batcher', () => ({
  scheduleInvalidation: vi.fn(),
}));
vi.mock('@/lib/notification-query-map', () => ({ NOTIFICATION_QUERY_MAP: {} }));
vi.mock('@/hooks/notifications/use-notifications', () => ({
  notificationsQueryKey: ['notifications'],
}));

// ─── Import after mocks ───────────────────────────────────────────────────────

import { useNotificationsSubscription } from '@/hooks/notifications/use-notifications-subscription';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeWrapper() {
  const queryClient = new QueryClient();
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

function renderSubscription() {
  return renderHook(() => useNotificationsSubscription(), {
    wrapper: makeWrapper(),
  });
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('useNotificationsSubscription — no session', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUserId = undefined;
    mockToken = undefined;
  });

  it('calls unsubscribeRealtime when there is no session', () => {
    renderSubscription();
    expect(mockUnsubscribeRealtime).toHaveBeenCalled();
  });

  it('does not call subscribeRealtime without a session', () => {
    renderSubscription();
    expect(mockSubscribeRealtime).not.toHaveBeenCalled();
  });
});

describe('useNotificationsSubscription — with session', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUserId = 'user-1';
    mockToken = 'supabase-token';
  });

  it('calls subscribeRealtime with userId and token', () => {
    renderSubscription();
    expect(mockSubscribeRealtime).toHaveBeenCalledWith(
      'user-1',
      'supabase-token',
      expect.any(Function),
    );
  });

  it('calls unsubscribeRealtime on unmount (cleanup)', () => {
    const { unmount } = renderSubscription();
    vi.clearAllMocks();
    unmount();
    expect(mockUnsubscribeRealtime).toHaveBeenCalled();
  });

  it('removes pagehide and pageshow listeners on unmount', () => {
    const removeSpy = vi.spyOn(window, 'removeEventListener');
    const { unmount } = renderSubscription();
    unmount();
    expect(removeSpy).toHaveBeenCalledWith('pagehide', expect.any(Function));
    expect(removeSpy).toHaveBeenCalledWith('pageshow', expect.any(Function));
    removeSpy.mockRestore();
  });
});

describe('useNotificationsSubscription — bfcache events', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUserId = 'user-1';
    mockToken = 'supabase-token';
  });

  it('calls unsubscribeRealtime on pagehide', () => {
    renderSubscription();
    vi.clearAllMocks();
    window.dispatchEvent(new Event('pagehide'));
    expect(mockUnsubscribeRealtime).toHaveBeenCalled();
  });

  it('calls subscribeRealtime on pageshow when persisted=true (bfcache restore)', () => {
    renderSubscription();
    vi.clearAllMocks();
    window.dispatchEvent(
      new PageTransitionEvent('pageshow', { persisted: true }),
    );
    expect(mockSubscribeRealtime).toHaveBeenCalledWith(
      'user-1',
      'supabase-token',
      expect.any(Function),
    );
  });

  it('does not call subscribeRealtime on pageshow when persisted=false (normal load)', () => {
    renderSubscription();
    vi.clearAllMocks();
    window.dispatchEvent(
      new PageTransitionEvent('pageshow', { persisted: false }),
    );
    expect(mockSubscribeRealtime).not.toHaveBeenCalled();
  });
});
