import { act } from 'react';

import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { EndPartnershipDialog } from '@/components/partners/end-partnership-dialog';

type Props = React.ComponentProps<typeof EndPartnershipDialog>;

function renderDialog(props: Partial<Props> = {}) {
  return render(
    <EndPartnershipDialog
      open={false}
      onOpenChange={vi.fn()}
      partnerName="Alice"
      isPending={false}
      onConfirm={vi.fn()}
      {...props}
    />,
  );
}

// ─── Closed state ─────────────────────────────────────────────────────────────

describe('EndPartnershipDialog — closed', () => {
  it('renders nothing when open=false', () => {
    renderDialog({ open: false });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

// ─── Open state ───────────────────────────────────────────────────────────────

describe('EndPartnershipDialog — open', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('shows the dialog', () => {
    renderDialog({ open: true });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('shows partner name in the title', () => {
    renderDialog({ open: true });
    expect(screen.getByText(/End partnership with Alice/i)).toBeInTheDocument();
  });

  it('falls back to "this partner" when partnerName is null', () => {
    renderDialog({ open: true, partnerName: null });
    expect(
      screen.getByText(/End partnership with this partner/i),
    ).toBeInTheDocument();
  });

  it('shows a Cancel button', () => {
    renderDialog({ open: true });
    expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
  });

  it('shows "End in 5s" on confirm button initially', () => {
    renderDialog({ open: true });
    expect(
      screen.getByRole('button', { name: /end in 5s/i }),
    ).toBeInTheDocument();
  });

  it('confirm button is disabled during countdown', () => {
    renderDialog({ open: true });
    expect(screen.getByRole('button', { name: /end in 5s/i })).toBeDisabled();
  });

  it('confirm button is enabled after countdown completes', async () => {
    renderDialog({ open: true });
    await act(async () => {
      vi.advanceTimersByTime(5000);
    });
    expect(
      screen.getByRole('button', { name: /yes, end partnership/i }),
    ).toBeEnabled();
  });

  it('calls onConfirm when clicked after countdown', async () => {
    const onConfirm = vi.fn();
    renderDialog({ open: true, onConfirm });
    await act(async () => {
      vi.advanceTimersByTime(5000);
    });
    fireEvent.click(
      screen.getByRole('button', { name: /yes, end partnership/i }),
    );
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it('shows "Ending..." and stays disabled when isPending=true', async () => {
    renderDialog({ open: true, isPending: true });
    await act(async () => {
      vi.advanceTimersByTime(5000);
    });
    const btn = screen.getByRole('button', { name: /ending/i });
    expect(btn).toBeDisabled();
  });

  it('calls onOpenChange(false) when Cancel is clicked', () => {
    const onOpenChange = vi.fn();
    renderDialog({ open: true, onOpenChange });
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
