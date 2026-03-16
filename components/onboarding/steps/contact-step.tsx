'use client';

import { useOnboarding } from '@/components/onboarding/onboarding-context';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function ContactStep() {
  const { contactInfo, setContactInfo } = useOnboarding();

  return (
    <div>
      <h2 className="mb-1 text-lg font-semibold text-foreground">
        How can your partner reach you?
      </h2>
      <p className="mb-4 text-sm text-text-dim">
        Share a Discord handle, Twitter, or any preferred contact method.
      </p>

      <Label
        htmlFor="onboarding-contact"
        className="mb-1.5 text-[0.6875rem] uppercase tracking-wide text-text-muted"
      >
        Contact info
      </Label>
      <Input
        id="onboarding-contact"
        value={contactInfo}
        onChange={(e) => setContactInfo(e.target.value)}
        placeholder="e.g. @yourhandle on Discord"
        autoFocus
      />
    </div>
  );
}
