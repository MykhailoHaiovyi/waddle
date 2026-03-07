import type { Metadata } from 'next';
import { LogSessionForm } from '@/components/sessions/log-session-form';

export const metadata: Metadata = { title: 'Sessions' };
import { SessionList } from '@/components/sessions/session-list';

export default function SessionsPage() {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <LogSessionForm />
      <SessionList />
    </div>
  );
}
