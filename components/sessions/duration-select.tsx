import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

import { SESSION_DURATIONS } from '@/lib/constants';

type DurationSelectProps = {
  value: number;
  onChange: (value: number) => void;
};

export function DurationSelect({ value, onChange }: DurationSelectProps) {
  return (
    <Select value={String(value)} onValueChange={(v) => onChange(Number(v))}>
      <SelectTrigger>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {SESSION_DURATIONS.map((d) => (
          <SelectItem key={d} value={String(d)}>
            {d} minutes
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
