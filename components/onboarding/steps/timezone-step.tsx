'use client';

import { useOnboarding } from '@/components/onboarding/onboarding-context';
import { VirtualizedSelect } from '@/components/shared/virtualized-select';

import { timezones } from '@/lib/constants';

export function TimezoneStep() {
  const { timezone, setTimezone } = useOnboarding();

  return (
    <div>
      <h2 className="mb-1 text-lg font-semibold text-foreground">
        What's your timezone?
      </h2>
      <p className="mb-4 text-sm text-text-dim">
        We auto-detected yours. Change it if needed.
      </p>

      <VirtualizedSelect
        options={timezones}
        value={timezone}
        onValueChange={setTimezone}
        placeholder="Select timezone"
      />
    </div>
  );
}
