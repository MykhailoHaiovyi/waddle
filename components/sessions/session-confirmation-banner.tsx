'use client';

import { useState } from 'react';

import { Check, Clock, X } from 'lucide-react';
import { toast } from 'sonner';

import { useConfirmSession } from '@/hooks/sessions/use-confirm-session';
import { useRejectSession } from '@/hooks/sessions/use-reject-session';
import { usePendingConfirmations } from '@/hooks/sessions/use-sessions';

const SESSION_TYPE_LABELS: Record<string, string> = {
  CHECKIN: 'Check-in',
  CODE_REVIEW: 'Code review',
  LEARNING: 'Learning',
  PAIR_PROGRAMMING: 'Pair programming',
};

export function SessionConfirmationBanner() {
  const { data: pending = [] } = usePendingConfirmations();
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const confirmMutation = useConfirmSession();
  const rejectMutation = useRejectSession();

  if (pending.length === 0) return null;

  const handleConfirm = async (id: string) => {
    setLoadingId(id);
    const result = await confirmMutation.mutateAsync(id);
    setLoadingId(null);
    if (!result.ok) {
      toast.error(result.error);
    }
  };

  const handleReject = async (id: string) => {
    setLoadingId(id);
    const result = await rejectMutation.mutateAsync(id);
    setLoadingId(null);
    if (!result.ok) {
      toast.error(result.error);
    }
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
