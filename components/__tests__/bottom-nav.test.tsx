import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

// ─── Next.js mocks ────────────────────────────────────────────────────────────

let mockPathname = '/dashboard';

vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
}));

// Render Link as a plain anchor so we can inspect hrefs
vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: React.ReactNode;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

// ─── Hook mocks ───────────────────────────────────────────────────────────────

let mockBadges: Record<string, number> = {};

vi.mock('@/hooks/ui/use-nav-badges', () => ({
  useNavBadges: () => mockBadges,
}));

vi.mock('@/hooks/ui/use-nav-prefetch', () => ({
  useNavPrefetch: () => () => ({}),
}));

vi.mock('@/routes/route-queries', () => ({ routeQueries: {} }));

// ─── Import after mocks ───────────────────────────────────────────────────────

import { BottomNav } from '@/components/layout/bottom-nav';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function renderNav(pathname: string, badges: Record<string, number> = {}) {
  mockPathname = pathname;
  mockBadges = badges;
  return render(<BottomNav />);
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('BottomNav — active link', () => {
  it('marks Dashboard link active on /dashboard', () => {
    renderNav('/dashboard');
    const link = screen.getByRole('link', { name: /dashboard/i });
    expect(link.className).toContain('text-teal');
  });

  it('does not mark other links active on /dashboard', () => {
    renderNav('/dashboard');
    const sessionsLink = screen.getByRole('link', { name: /sessions/i });
    expect(sessionsLink.className).not.toContain('text-teal');
  });

  it('marks Find Match active on /matches/discover', () => {
    renderNav('/matches/discover');
    const link = screen.getByRole('link', { name: /find match/i });
    expect(link.className).toContain('text-teal');
  });

  it('marks Find Match active on any /matches/* sub-path (via activePrefix)', () => {
    renderNav('/matches/requests');
    const link = screen.getByRole('link', { name: /find match/i });
    expect(link.className).toContain('text-teal');
  });

  it('marks Sessions active on /sessions', () => {
    renderNav('/sessions');
    const link = screen.getByRole('link', { name: /sessions/i });
    expect(link.className).toContain('text-teal');
  });
});

describe('BottomNav — badge counts', () => {
  it('shows no badge when count is 0', () => {
    renderNav('/dashboard', { discover: 0 });
    // Badge spans are not rendered at count 0
    expect(screen.queryByText('0')).not.toBeInTheDocument();
  });

  it('shows numeric badge when count is between 1 and 9', () => {
    renderNav('/dashboard', { discover: 3 });
    expect(screen.getByText('3')).toBeInTheDocument();
  });

  it('caps badge display at "9+" for counts over 9', () => {
    renderNav('/dashboard', { discover: 10 });
    expect(screen.getByText('9+')).toBeInTheDocument();
    expect(screen.queryByText('10')).not.toBeInTheDocument();
  });

  it('caps badge display at "9+" for large counts', () => {
    renderNav('/dashboard', { discover: 99 });
    expect(screen.getByText('9+')).toBeInTheDocument();
  });
});

describe('BottomNav — link hrefs', () => {
  it('Dashboard link points to /dashboard', () => {
    renderNav('/dashboard');
    expect(screen.getByRole('link', { name: /dashboard/i })).toHaveAttribute(
      'href',
      '/dashboard',
    );
  });

  it('Sessions link points to /sessions', () => {
    renderNav('/sessions');
    expect(screen.getByRole('link', { name: /sessions/i })).toHaveAttribute(
      'href',
      '/sessions',
    );
  });
});
