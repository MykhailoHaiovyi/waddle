'use client';

import { LogSessionForm } from '@/components/sessions/log-session-form';
import { SessionList } from '@/components/sessions/session-list';

export default function SessionsPage() {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <LogSessionForm />
      <SessionList />
    </div>
  );
}
