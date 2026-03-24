'use client';

import { useState } from 'react';

import { Check, Clock, X } from 'lucide-react';
import { toast } from 'sonner';

import { useInvalidate } from '@/hooks/use-invalidate';
import { usePendingConfirmations } from '@/hooks/use-sessions';

import { confirmSession, rejectSession } from '@/lib/actions/sessions';

const SESSION_TYPE_LABELS: Record<string, string> = {
  CHECKIN: 'Check-in',
  CODE_REVIEW: 'Code review',
  LEARNING: 'Learning',
  PAIR_PROGRAMMING: 'Pair programming',
};

export function SessionConfirmationBanner() {
  const invalidate = useInvalidate();
  const { data: pending = [] } = usePendingConfirmations();
  const [loadingId, setLoadingId] = useState<string | null>(null);

  if (pending.length === 0) return null;

  const invalidateAll = () =>
    Promise.all([invalidate.sessions(), invalidate.dashboard()]);

  const handleConfirm = async (id: string) => {
    setLoadingId(id);
    const result = await confirmSession(id);
    setLoadingId(null);
    if ('error' in result) {
      toast.error(result.error);
      return;
    }
    await invalidateAll();
  };

  const handleReject = async (id: string) => {
    setLoadingId(id);
    const result = await rejectSession(id);
    setLoadingId(null);
    if ('error' in result) {
      toast.error(result.error);
      return;
    }
    await invalidateAll();
  };

  return (
    <div className="mb-4 flex flex-col gap-2">
      {pending.map((item) => (
        <div
          key={item.id}
          data-testid="confirmation-banner"
          className="flex flex-col gap-2 rounded-lg border border-warning/30 bg-warning/5 p-3"
        >
          <div className="flex items-start gap-2">
            <Clock size={14} className="mt-0.5 shrink-0 text-warning" />
            <p className="text-[13px]">
              <strong>{item.partnerName}</strong> logged a{' '}
              {item.description || SESSION_TYPE_LABELS[item.type]},{' '}
              {item.durationMins} min. Did this happen?
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => handleConfirm(item.id)}
              disabled={loadingId === item.id}
              className="flex items-center gap-1 rounded-md bg-teal/10 px-3 py-1.5 text-xs font-medium text-teal transition-opacity hover:bg-teal/20 disabled:opacity-50"
            >
              <Check size={12} />
              Confirm
            </button>
            <button
              type="button"
              onClick={() => handleReject(item.id)}
              disabled={loadingId === item.id}
              className="flex items-center gap-1 rounded-md bg-coral/10 px-3 py-1.5 text-xs font-medium text-coral transition-opacity hover:bg-coral/20 disabled:opacity-50"
            >
              <X size={12} />
              Not accurate
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
