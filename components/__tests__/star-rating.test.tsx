import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { StarRating } from '@/components/sessions/star-rating';

describe('StarRating', () => {
  it('renders 5 star buttons', () => {
    render(<StarRating value={undefined} onChange={vi.fn()} />);
    expect(screen.getAllByRole('button')).toHaveLength(5);
  });

  it('labels buttons correctly', () => {
    render(<StarRating value={undefined} onChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: '1 star' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '5 stars' })).toBeInTheDocument();
  });

  it('marks the selected star as pressed', () => {
    render(<StarRating value={3} onChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: '3 stars' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('does not mark other stars as pressed', () => {
    render(<StarRating value={3} onChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: '1 star' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(screen.getByRole('button', { name: '5 stars' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('calls onChange with the clicked star value', async () => {
    const onChange = vi.fn();
    render(<StarRating value={undefined} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: '4 stars' }));
    expect(onChange).toHaveBeenCalledWith(4);
  });

  it('calls onChange with undefined when clicking the already-selected star (deselect)', async () => {
    const onChange = vi.fn();
    render(<StarRating value={3} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: '3 stars' }));
    expect(onChange).toHaveBeenCalledWith(undefined);
  });

  it('calls onChange once per click', async () => {
    const onChange = vi.fn();
    render(<StarRating value={undefined} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: '2 stars' }));
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
