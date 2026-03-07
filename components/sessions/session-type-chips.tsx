import type { SessionType } from '@prisma/client';

import { SESSION_TYPES } from '@/lib/constants';
import { cn } from '@/lib/utils';

type SessionTypeChipsProps = {
  value: SessionType;
  onChange: (value: SessionType) => void;
  size?: 'sm' | 'md';
};

export function SessionTypeChips({
  value,
  onChange,
  size = 'md',
}: SessionTypeChipsProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {SESSION_TYPES.map((st) => {
        const selected = value === st.value;
        return (
          <button
            key={st.value}
            type="button"
            onClick={() => onChange(st.value)}
            className={cn(
              'cursor-pointer rounded-lg border text-sm font-medium transition-colors',
              size === 'md' ? 'px-4 py-2.5' : 'px-3 py-2',
              selected
                ? 'border-teal bg-teal-bg text-teal'
                : 'border-border text-text-dim hover:border-border-hv',
            )}
          >
            {st.label}
          </button>
        );
      })}
    </div>
  );
}
