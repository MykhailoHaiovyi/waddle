import { cn } from '@/lib/utils';

type StarRatingProps = {
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  className?: string;
};

export function StarRating({ value, onChange, className }: StarRatingProps) {
  return (
    <div className="flex gap-1.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          aria-label={`${star} ${star === 1 ? 'star' : 'stars'}`}
          aria-pressed={star === value}
          onClick={() => onChange(star === value ? undefined : star)}
          className={cn(
            'cursor-pointer text-2xl transition-colors',
            star <= (value ?? 0) ? 'text-teal' : 'text-border',
            className,
          )}
        >
          ★
        </button>
      ))}
    </div>
  );
}
