import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockPush = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}));

vi.mock('@/lib/actions/onboarding', () => ({
  completeOnboarding: vi.fn(),
}));

// TimezoneStep uses VirtualizedSelect + @tanstack/react-virtual which requires
// real layout measurements. Replace it with a stub that satisfies the step's
// isValid check (timezone is pre-populated from Intl so it's always truthy).
vi.mock('@/components/onboarding/steps/timezone-step', () => ({
  TimezoneStep: () => <div>Timezone step</div>,
}));

// ─── Import after mocks ───────────────────────────────────────────────────────

import { OnboardingWizard } from '@/components/onboarding/onboarding-wizard';

import { completeOnboarding } from '@/lib/actions/onboarding';

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Navigate the wizard to step N (0-indexed) by making valid selections. */
async function advanceToStep(targetStep: number) {
  const user = userEvent.setup();

  // Step 0 → 1: enter a display name
  if (targetStep >= 1) {
    await user.type(
      screen.getByRole('textbox', { name: /display name/i }),
      'Alice',
    );
    await user.click(screen.getByRole('button', { name: 'Next' }));
  }
  // Step 1 → 2: select a skill
  if (targetStep >= 2) {
    await user.click(screen.getByRole('button', { name: 'Angular' }));
    await user.click(screen.getByRole('button', { name: 'Next' }));
  }
  // Step 2 → 3: select a goal
  if (targetStep >= 3) {
    await user.click(screen.getByRole('button', { name: 'Accountability' }));
    await user.click(screen.getByRole('button', { name: 'Next' }));
  }
  // Step 3 → 4: select experience
  if (targetStep >= 4) {
    await user.click(
      screen.getByRole('button', { name: /Junior \(0-2 years\)/i }),
    );
    await user.click(screen.getByRole('button', { name: 'Next' }));
  }
  // Step 4 → 5: timezone pre-filled, just advance
  if (targetStep >= 5) {
    await user.click(screen.getByRole('button', { name: 'Next' }));
  }
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('OnboardingWizard — initial render', () => {
  it('shows Step 1 of 6', () => {
    render(<OnboardingWizard />);
    expect(screen.getByText(/Step 1 of 6/i)).toBeInTheDocument();
  });

  it('shows the Name step heading', () => {
    render(<OnboardingWizard />);
    expect(screen.getByText(/What should we call you/i)).toBeInTheDocument();
  });

  it('shows a Next button', () => {
    render(<OnboardingWizard />);
    expect(screen.getByRole('button', { name: 'Next' })).toBeInTheDocument();
  });

  it('does not show a Back button on step 1', () => {
    render(<OnboardingWizard />);
    expect(
      screen.queryByRole('button', { name: /back/i }),
    ).not.toBeInTheDocument();
  });
});

describe('OnboardingWizard — step 1 validation (Name)', () => {
  it('shows error when clicking Next without entering a name', async () => {
    render(<OnboardingWizard />);
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Name is required')).toBeInTheDocument();
  });

  it('clears the error after entering a name', async () => {
    render(<OnboardingWizard />);
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    await userEvent.type(
      screen.getByRole('textbox', { name: /display name/i }),
      'Alice',
    );
    expect(screen.queryByText('Name is required')).not.toBeInTheDocument();
  });
});

describe('OnboardingWizard — step 2 validation (Skills)', () => {
  it('shows error when clicking Next without selecting a skill', async () => {
    render(<OnboardingWizard />);
    await advanceToStep(1);
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Select at least one skill')).toBeInTheDocument();
  });

  it('clears the error after selecting a skill', async () => {
    render(<OnboardingWizard />);
    await advanceToStep(1);
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    await userEvent.click(screen.getByRole('button', { name: 'Angular' }));
    expect(
      screen.queryByText('Select at least one skill'),
    ).not.toBeInTheDocument();
  });
});

describe('OnboardingWizard — step navigation', () => {
  it('advances to step 2 after entering a name and clicking Next', async () => {
    render(<OnboardingWizard />);
    await advanceToStep(1);
    expect(screen.getByText(/Step 2 of 6/i)).toBeInTheDocument();
  });

  it('shows Back button from step 2 onward', async () => {
    render(<OnboardingWizard />);
    await advanceToStep(1);
    expect(screen.getByRole('button', { name: /back/i })).toBeInTheDocument();
  });

  it('goes back to step 1 when Back is clicked on step 2', async () => {
    render(<OnboardingWizard />);
    await advanceToStep(1);
    await userEvent.click(screen.getByRole('button', { name: /back/i }));
    expect(screen.getByText(/Step 1 of 6/i)).toBeInTheDocument();
  });

  it('shows "Complete" button on the last step', async () => {
    render(<OnboardingWizard />);
    await advanceToStep(5);
    expect(
      screen.getByRole('button', { name: /complete/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Next' }),
    ).not.toBeInTheDocument();
  });
});

describe('OnboardingWizard — final submit', () => {
  it('calls completeOnboarding and redirects on valid submit', async () => {
    vi.mocked(completeOnboarding).mockResolvedValue({ success: true } as never);
    render(<OnboardingWizard />);
    await advanceToStep(5);

    // Fill contact info (required on last step)
    await userEvent.type(
      screen.getByRole('textbox', { name: /contact info/i }),
      '@alice',
    );
    await userEvent.click(screen.getByRole('button', { name: /complete/i }));

    expect(completeOnboarding).toHaveBeenCalledOnce();
    expect(mockPush).toHaveBeenCalledWith('/dashboard');
  });

  it('shows error when completeOnboarding returns an error', async () => {
    vi.mocked(completeOnboarding).mockResolvedValue({
      error: 'Server error',
    } as never);
    render(<OnboardingWizard />);
    await advanceToStep(5);

    await userEvent.type(
      screen.getByRole('textbox', { name: /contact info/i }),
      '@alice',
    );
    await userEvent.click(screen.getByRole('button', { name: /complete/i }));

    expect(await screen.findByText('Server error')).toBeInTheDocument();
  });

  it('shows validation error when trying to complete without contact info', async () => {
    render(<OnboardingWizard />);
    await advanceToStep(5);
    await userEvent.click(screen.getByRole('button', { name: /complete/i }));
    expect(
      screen.getByText('Contact information is required'),
    ).toBeInTheDocument();
  });
});
