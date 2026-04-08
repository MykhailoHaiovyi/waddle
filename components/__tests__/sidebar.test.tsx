import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

// ─── Mocks ────────────────────────────────────────────────────────────────────

let mockPathname = '/dashboard';

vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
}));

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

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    // biome-ignore lint/a11y/useAltText: test stub
    <img src={src} alt={alt} />
  ),
}));

vi.mock('@/routes/route-queries', () => ({ routeQueries: {} }));

let mockBadges: Record<string, number> = {};
vi.mock('@/hooks/ui/use-nav-badges', () => ({
  useNavBadges: () => mockBadges,
}));

vi.mock('@/hooks/ui/use-nav-prefetch', () => ({
  useNavPrefetch: () => () => ({}),
}));

vi.mock('@/hooks/profile/use-profile', () => ({
  useProfile: () => ({ data: undefined }),
}));

vi.mock('@/components/shared/logout-button', () => ({
  LogoutButton: () => <button type="button">Sign out</button>,
}));

// ─── Import after mocks ───────────────────────────────────────────────────────

import { Sidebar } from '@/components/layout/sidebar';

// ─── Helpers ──────────────────────────────────────────────────────────────────

type SidebarUser = React.ComponentProps<typeof Sidebar>['user'];

const defaultUser: SidebarUser = {
  name: 'Alice',
  email: 'alice@example.com',
  image: null,
};

function renderSidebar(
  pathname: string,
  badges: Record<string, number> = {},
  user = defaultUser,
) {
  mockPathname = pathname;
  mockBadges = badges;
  return render(<Sidebar user={user} />);
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('Sidebar — active link', () => {
  it('marks Dashboard active on /dashboard', () => {
    renderSidebar('/dashboard');
    const link = screen.getByRole('link', { name: /dashboard/i });
    expect(link.className).toContain('text-teal');
  });

  it('does not mark Sessions active when on /dashboard', () => {
    renderSidebar('/dashboard');
    const link = screen.getByRole('link', { name: /sessions/i });
    expect(link.className).not.toContain('text-teal');
  });

  it('marks Find Match active on /matches/discover', () => {
    renderSidebar('/matches/discover');
    const link = screen.getByRole('link', { name: /find match/i });
    expect(link.className).toContain('text-teal');
  });

  it('marks Find Match active on /matches/requests (via activePrefix)', () => {
    renderSidebar('/matches/requests');
    const link = screen.getByRole('link', { name: /find match/i });
    expect(link.className).toContain('text-teal');
  });

  it('marks Profile active on /profile', () => {
    renderSidebar('/profile');
    const link = screen.getByRole('link', { name: /profile/i });
    expect(link.className).toContain('text-teal');
  });
});

describe('Sidebar — badge counts', () => {
  it('does not show badge when count is 0', () => {
    renderSidebar('/dashboard', { discover: 0 });
    expect(screen.queryByText('0')).not.toBeInTheDocument();
  });

  it('shows numeric badge when count is between 1 and 9', () => {
    renderSidebar('/dashboard', { discover: 5 });
    expect(screen.getByText('5')).toBeInTheDocument();
  });

  it('caps badge at "9+" for counts over 9', () => {
    renderSidebar('/dashboard', { discover: 15 });
    expect(screen.getByText('9+')).toBeInTheDocument();
    expect(screen.queryByText('15')).not.toBeInTheDocument();
  });
});

describe('Sidebar — user section', () => {
  it('shows the user name', () => {
    renderSidebar('/dashboard');
    expect(screen.getByText('Alice')).toBeInTheDocument();
  });

  it('shows user email', () => {
    renderSidebar('/dashboard');
    expect(screen.getByText('alice@example.com')).toBeInTheDocument();
  });

  it('shows initials when image is null', () => {
    renderSidebar(
      '/dashboard',
      {},
      { name: 'Alice Bob', email: null, image: null },
    );
    expect(screen.getByText('AB')).toBeInTheDocument();
  });

  it('renders avatar img when image is provided', () => {
    renderSidebar(
      '/dashboard',
      {},
      {
        name: 'Alice',
        email: null,
        image: 'https://example.com/avatar.jpg',
      },
    );
    expect(screen.getByRole('img', { name: 'Alice' })).toBeInTheDocument();
  });
});
