'use client';

import { VirtualizedSelect } from '@/components/shared/virtualized-select';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

import { EXPERIENCE_LEVELS, GOAL_TYPES, timezones } from '@/lib/constants';
import type { MatchFilters } from '@/lib/validations/filters';

type MatchFiltersBarProps = {
  filters: MatchFilters;
  onFiltersChange: (filters: MatchFilters) => void;
};

const tzOptions = [{ value: 'ALL', label: 'Any timezone' }, ...timezones];

export function MatchFiltersBar({
  filters,
  onFiltersChange,
}: MatchFiltersBarProps) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
      <Select
        value={filters.experience}
        onValueChange={(value) =>
          onFiltersChange({
            ...filters,
            experience: value as MatchFilters['experience'],
          })
        }
      >
        <SelectTrigger className="h-11 w-full sm:w-45">
          <SelectValue placeholder="Experience" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="ALL">All levels</SelectItem>
          {EXPERIENCE_LEVELS.map((level) => (
            <SelectItem key={level.value} value={level.value}>
              {level.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <div className="w-full sm:w-65">
        <VirtualizedSelect
          options={tzOptions}
          value={filters.timezone}
          onValueChange={(value) =>
            onFiltersChange({ ...filters, timezone: value })
          }
          placeholder="Any timezone"
        />
      </div>

      <Select
        value={filters.goal}
        onValueChange={(value) =>
          onFiltersChange({ ...filters, goal: value as MatchFilters['goal'] })
        }
      >
        <SelectTrigger className="h-11 w-full sm:w-50">
          <SelectValue placeholder="Goal" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="ALL">Any goal</SelectItem>
          {GOAL_TYPES.map((goal) => (
            <SelectItem key={goal.value} value={goal.value}>
              {goal.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
