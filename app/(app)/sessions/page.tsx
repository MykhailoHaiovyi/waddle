import type { Metadata } from 'next';

import { LogSessionForm } from '@/components/sessions/log-session-form';
import { SessionList } from '@/components/sessions/session-list';

export const metadata: Metadata = { title: 'Sessions' };

export default async function SessionsPage() {
  // Dynamic import keeps the dev module (and its server action) out of the
  // production bundle entirely — a static import would register the action
  // endpoint even when the JSX branch is dead code.
  const DevButton =
    process.env.NODE_ENV === 'development'
      ? (await import('@/components/dev/simulate-partner-session-button'))
          .SimulatePartnerSessionButton
      : null;

  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      <div className="flex-1">
        <LogSessionForm />
        {DevButton && (
          <div className="mt-3">
            <DevButton />
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <SessionList />
      </div>
    </div>
  );
}
