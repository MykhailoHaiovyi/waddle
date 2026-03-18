import type { Metadata } from 'next';

import { SimulatePartnerSessionButton } from '@/components/dev/simulate-partner-session-button';
import { LogSessionForm } from '@/components/sessions/log-session-form';
import { SessionList } from '@/components/sessions/session-list';

export const metadata: Metadata = { title: 'Sessions' };

export default function SessionsPage() {
  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      <div className="flex-1">
        <LogSessionForm />
        {process.env.NODE_ENV === 'development' && (
          <div className="mt-3">
            <SimulatePartnerSessionButton />
          </div>
        )}
      </div>
      <div className="flex-1">
        <SessionList />
      </div>
    </div>
  );
}
