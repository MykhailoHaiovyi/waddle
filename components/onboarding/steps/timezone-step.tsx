'use client';

import { useOnboarding } from '@/components/onboarding/onboarding-context';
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

      <select
        value={timezone}
        onChange={(e) => setTimezone(e.target.value)}
        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
      >
        <option value="" disabled>
          Select timezone
        </option>
        {timezones.map((tz) => (
          <option key={tz.value} value={tz.value}>
            {tz.label}
          </option>
        ))}
      </select>
    </div>
  );
}
