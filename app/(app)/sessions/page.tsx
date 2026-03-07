import type { Metadata } from 'next';

import { LogSessionForm } from '@/components/sessions/log-session-form';
import { SessionList } from '@/components/sessions/session-list';

export const metadata: Metadata = { title: 'Sessions' };

export default function SessionsPage() {
  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      <div className='flex-1'>
        <LogSessionForm />
      </div>
      <div className='flex-1'>
        <SessionList />
      </div>
    </div>
  );
}
