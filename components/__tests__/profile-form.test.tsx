import type { ReactNode } from 'react';
import { act } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

// ─── Mocks ────────────────────────────────────────────────────────────────────

vi.mock('@/lib/db', () => ({ db: {} }));

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    // biome-ignore lint/a11y/useAltText: test stub
    <img src={src} alt={alt} />
  ),
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));

// VirtualizedSelect uses @tanstack/react-virtual which requires real layout.
// Replace with a plain native select for testability.
vi.mock('@/components/shared/virtualized-select', () => ({
  VirtualizedSelect: ({
    value,
    onValueChange,
    placeholder,
    'aria-label': ariaLabel,
  }: {
    value?: string;
    onValueChange?: (v: string) => void;
    placeholder?: string;
    'aria-label'?: string;
  }) => (
    <select
      aria-label={ariaLabel ?? placeholder}
      value={value}
      onChange={(e) => onValueChange?.(e.target.value)}
    >
      {value && <option value={value}>{value}</option>}
    </select>
  ),
}));

const mockInvalidate = {
  profile: vi.fn(),
  matches: vi.fn(),
  achievements: vi.fn(),
  partners: vi.fn(),
};
vi.mock('@/hooks/shared/use-invalidate', () => ({
  useInvalidate: () => mockInvalidate,
}));

const mockUpdateProfile = vi.fn();
vi.mock('@/lib/actions/profile', () => ({
  updateProfile: (...args: unknown[]) => mockUpdateProfile(...args),
}));

// ─── Import after mocks ───────────────────────────────────────────────────────

import { ProfileForm } from '@/components/profile/profile-form';

import type { ProfileUser } from '@/types';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeUser(overrides: Partial<ProfileUser> = {}): ProfileUser {
  return {
    id: 'u1',
    name: 'Alice',
    image: null,
    bio: '',
    experience: 'MID',
    timezone: 'UTC',
    contactInfo: '',
    isLooking: true,
    xp: 0,
    maxPartners: 3,
    activePartnersCount: 0,
    skills: [{ skill: { name: 'TypeScript' } }],
    goals: [{ goal: 'ACCOUNTABILITY' }],
    accounts: [],
    ...overrides,
  };
}

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

async function renderForm(user = makeUser()) {
  let result!: ReturnType<typeof render>;
  await act(async () => {
    result = render(<ProfileForm user={user} />, { wrapper });
  });
  return result;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('ProfileForm — field rendering', () => {
  it('pre-populates the name field with user.name', async () => {
    await renderForm();
    expect(screen.getByRole('textbox', { name: /display name/i })).toHaveValue(
      'Alice',
    );
  });

  it('shows the level badge based on user.xp', async () => {
    await renderForm(makeUser({ xp: 0 }));
    expect(screen.getByText('Level 1')).toBeInTheDocument();
  });

  it('shows a higher level for higher xp', async () => {
    await renderForm(makeUser({ xp: 2000 }));
    expect(screen.getByText('Level 3')).toBeInTheDocument();
  });

  it('shows the user name in the header', async () => {
    await renderForm();
    expect(screen.getByText('Alice')).toBeInTheDocument();
  });
});

describe('ProfileForm — goal toggle', () => {
  it('renders all 4 goal buttons', async () => {
    await renderForm();
    expect(
      screen.getByRole('button', { name: 'Learning Together' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Accountability' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Pair Programming' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Code Reviews' }),
    ).toBeInTheDocument();
  });

  it('marks the user pre-selected goal with active styles', async () => {
    await renderForm(makeUser({ goals: [{ goal: 'ACCOUNTABILITY' }] }));
    const btn = screen.getByRole('button', { name: 'Accountability' });
    expect(btn.className).toContain('border-teal');
  });

  it('deselects a goal when clicked again', async () => {
    await renderForm(makeUser({ goals: [{ goal: 'ACCOUNTABILITY' }] }));
    await userEvent.click(
      screen.getByRole('button', { name: 'Accountability' }),
    );
    const btn = screen.getByRole('button', { name: 'Accountability' });
    expect(btn.className).not.toContain('border-teal');
  });

  it('selects an unselected goal when clicked', async () => {
    await renderForm(makeUser({ goals: [{ goal: 'ACCOUNTABILITY' }] }));
    await userEvent.click(
      screen.getByRole('button', { name: 'Learning Together' }),
    );
    const btn = screen.getByRole('button', { name: 'Learning Together' });
    expect(btn.className).toContain('border-teal');
  });
});

describe('ProfileForm — skill toggle', () => {
  it('marks a pre-selected skill with active styles', async () => {
    await renderForm(makeUser({ skills: [{ skill: { name: 'TypeScript' } }] }));
    const btn = screen.getByRole('button', { name: 'TypeScript' });
    expect(btn.className).toContain('border-teal');
  });

  it('deselects a skill when clicked', async () => {
    await renderForm(makeUser({ skills: [{ skill: { name: 'TypeScript' } }] }));
    await userEvent.click(screen.getByRole('button', { name: 'TypeScript' }));
    const btn = screen.getByRole('button', { name: 'TypeScript' });
    expect(btn.className).not.toContain('border-teal');
  });
});

describe('ProfileForm — save button state', () => {
  it('save button is disabled when form is clean (not dirty)', async () => {
    await renderForm();
    expect(
      screen.getByRole('button', { name: /save changes/i }),
    ).toBeDisabled();
  });

  it('save button is enabled after editing the name', async () => {
    await renderForm();
    const nameInput = screen.getByRole('textbox', { name: /display name/i });
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, 'Alicia');
    expect(screen.getByRole('button', { name: /save changes/i })).toBeEnabled();
  });

  it('save button is disabled when name is cleared (invalid)', async () => {
    await renderForm();
    const nameInput = screen.getByRole('textbox', { name: /display name/i });
    await userEvent.clear(nameInput);
    expect(
      screen.getByRole('button', { name: /save changes/i }),
    ).toBeDisabled();
  });
});

describe('ProfileForm — submit', () => {
  it('calls updateProfile on save', async () => {
    mockUpdateProfile.mockResolvedValue({ ok: true, data: null });
    await renderForm();
    const nameInput = screen.getByRole('textbox', { name: /display name/i });
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, 'Alicia');
    await userEvent.click(
      screen.getByRole('button', { name: /save changes/i }),
    );
    expect(mockUpdateProfile).toHaveBeenCalledOnce();
  });

  it('shows "Profile saved!" on success', async () => {
    mockUpdateProfile.mockResolvedValue({ ok: true, data: null });
    await renderForm();
    const nameInput = screen.getByRole('textbox', { name: /display name/i });
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, 'Alicia');
    await userEvent.click(
      screen.getByRole('button', { name: /save changes/i }),
    );
    expect(await screen.findByText('Profile saved!')).toBeInTheDocument();
  });

  it('shows error message when action returns an error', async () => {
    mockUpdateProfile.mockResolvedValue({
      ok: false,
      error: 'Something went wrong',
    });
    await renderForm();
    const nameInput = screen.getByRole('textbox', { name: /display name/i });
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, 'Alicia');
    await userEvent.click(
      screen.getByRole('button', { name: /save changes/i }),
    );
    expect(await screen.findByText('Something went wrong')).toBeInTheDocument();
  });
});
