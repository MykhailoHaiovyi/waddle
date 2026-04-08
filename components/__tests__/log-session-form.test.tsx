import type { ReactNode } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

// ─── Mocks ────────────────────────────────────────────────────────────────────

// Prevent DATABASE_URL error from transitive imports (action → db)
vi.mock('@/lib/db', () => ({ db: {} }));

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    // biome-ignore lint/a11y/useAltText: test stub
    <img src={src} alt={alt} />
  ),
}));

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

vi.mock('@/hooks/ui/use-nav-prefetch', () => ({
  useNavPrefetch: () => () => ({}),
}));

vi.mock('@/hooks/shared/use-invalidate', () => ({
  useInvalidate: () => ({
    sessions: vi.fn(),
    dashboard: vi.fn(),
  }),
}));

// These hooks are imported only for their exported query key constants.
// Mocking them avoids loading the action chain which pulls in next-auth.
vi.mock('@/hooks/dashboard/use-dashboard', () => ({
  dashboardStatsKey: ['dashboard-stats'],
}));
vi.mock('@/hooks/matches/use-matches', () => ({
  matchesPrefetchConfig: {},
  suggestedMatchesKey: ['suggested-matches'],
}));
vi.mock('@/hooks/sessions/use-sessions', () => ({
  recentSessionsKey: ['recent-sessions'],
  sessionsQueryKey: ['sessions'],
}));

let mockPartners: Array<{
  partnershipId: string;
  partnerName: string;
  partnerAvatar: string | null;
}> = [];
let mockIsLoading = false;

vi.mock('@/hooks/sessions/use-active-partners', () => ({
  useActivePartners: () => ({
    data: mockPartners,
    isLoading: mockIsLoading,
  }),
}));

const mockLogSession = vi.fn();
vi.mock('@/lib/actions/sessions', () => ({
  logSession: (...args: unknown[]) => mockLogSession(...args),
}));

// ─── Import after mocks ───────────────────────────────────────────────────────

import { LogSessionForm } from '@/components/sessions/log-session-form';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={makeQueryClient()}>
      {children}
    </QueryClientProvider>
  );
}

function renderForm() {
  return render(<LogSessionForm />, { wrapper });
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('LogSessionForm — empty state', () => {
  it('shows "No active partners yet" when partners array is empty', () => {
    mockPartners = [];
    mockIsLoading = false;
    renderForm();
    expect(screen.getByText(/No active partners yet/i)).toBeInTheDocument();
  });

  it('shows a "Find a partner" link pointing to /matches/discover', () => {
    mockPartners = [];
    mockIsLoading = false;
    renderForm();
    const link = screen.getByRole('link', { name: /find a partner/i });
    expect(link).toHaveAttribute('href', '/matches/discover');
  });

  it('submit button is disabled when no partner available', () => {
    mockPartners = [];
    mockIsLoading = false;
    renderForm();
    expect(
      screen.getByRole('button', { name: /submit session/i }),
    ).toBeDisabled();
  });
});

describe('LogSessionForm — with partners', () => {
  it('renders a button for each partner', () => {
    mockPartners = [
      { partnershipId: 'p1', partnerName: 'Alice', partnerAvatar: null },
      { partnershipId: 'p2', partnerName: 'Bob', partnerAvatar: null },
    ];
    mockIsLoading = false;
    renderForm();
    expect(screen.getByRole('button', { name: /alice/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /bob/i })).toBeInTheDocument();
  });

  it('auto-selects the partner when there is only one', () => {
    mockPartners = [
      { partnershipId: 'p1', partnerName: 'Alice', partnerAvatar: null },
    ];
    mockIsLoading = false;
    renderForm();
    // Submit button should be enabled (partner auto-selected)
    expect(
      screen.getByRole('button', { name: /submit session/i }),
    ).toBeEnabled();
  });

  it('submit button is disabled until a partner is selected', () => {
    mockPartners = [
      { partnershipId: 'p1', partnerName: 'Alice', partnerAvatar: null },
      { partnershipId: 'p2', partnerName: 'Bob', partnerAvatar: null },
    ];
    mockIsLoading = false;
    renderForm();
    expect(
      screen.getByRole('button', { name: /submit session/i }),
    ).toBeDisabled();
  });

  it('enables submit after selecting a partner', async () => {
    mockPartners = [
      { partnershipId: 'p1', partnerName: 'Alice', partnerAvatar: null },
      { partnershipId: 'p2', partnerName: 'Bob', partnerAvatar: null },
    ];
    mockIsLoading = false;
    renderForm();
    await userEvent.click(screen.getByRole('button', { name: /alice/i }));
    expect(
      screen.getByRole('button', { name: /submit session/i }),
    ).toBeEnabled();
  });
});

describe('LogSessionForm — submit', () => {
  it('calls logSession with selected partnershipId on submit', async () => {
    mockPartners = [
      { partnershipId: 'p1', partnerName: 'Alice', partnerAvatar: null },
    ];
    mockIsLoading = false;
    mockLogSession.mockResolvedValue({
      ok: true,
      data: { pairSession: {}, previewXpEarned: 50 },
    });
    renderForm();

    await userEvent.click(
      screen.getByRole('button', { name: /submit session/i }),
    );

    expect(mockLogSession).toHaveBeenCalledWith(
      expect.objectContaining({ partnershipId: 'p1' }),
    );
  });

  it('shows success message after successful submit', async () => {
    mockPartners = [
      { partnershipId: 'p1', partnerName: 'Alice', partnerAvatar: null },
    ];
    mockIsLoading = false;
    mockLogSession.mockResolvedValue({
      ok: true,
      data: { pairSession: {}, previewXpEarned: 50 },
    });
    renderForm();

    await userEvent.click(
      screen.getByRole('button', { name: /submit session/i }),
    );

    expect(await screen.findByText(/Session submitted!/i)).toBeInTheDocument();
  });

  it('shows error message when action returns an error', async () => {
    mockPartners = [
      { partnershipId: 'p1', partnerName: 'Alice', partnerAvatar: null },
    ];
    mockIsLoading = false;
    mockLogSession.mockResolvedValue({
      ok: false,
      error: 'Partnership not found',
    });
    renderForm();

    await userEvent.click(
      screen.getByRole('button', { name: /submit session/i }),
    );

    expect(
      await screen.findByText('Partnership not found'),
    ).toBeInTheDocument();
  });
});
