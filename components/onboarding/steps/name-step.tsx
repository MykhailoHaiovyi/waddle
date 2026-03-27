'use client';

import { useOnboarding } from '@/components/onboarding/onboarding-context';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function NameStep() {
  const { name, setName } = useOnboarding();

  return (
    <div>
      <h2 className="mb-1 text-lg font-semibold text-foreground">
        What should we call you?
      </h2>
      <p className="mb-4 text-sm text-text-dim">
        This is how you'll appear to your coding partners.
      </p>

      <Label
        htmlFor="onboarding-name"
        className="mb-1.5 text-[0.6875rem] uppercase tracking-wide text-text-muted"
      >
        Display name
      </Label>
      <Input
        id="onboarding-name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="e.g. Alex"
        autoFocus
      />
    </div>
  );
}
