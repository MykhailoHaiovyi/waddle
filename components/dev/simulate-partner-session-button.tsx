'use client';

import { useState } from 'react';

import { useQueryClient } from '@tanstack/react-query';

import { pendingConfirmationsKey } from '@/hooks/use-sessions';

import { simulatePartnerSession } from '@/lib/actions/dev';

export function SimulatePartnerSessionButton() {
  if (process.env.NODE_ENV !== 'development') return null;

  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const handleClick = async () => {
    setLoading(true);
    setMsg(null);
    const result = await simulatePartnerSession();
    setLoading(false);
    if ('error' in result) {
      setMsg(result.error);
    } else {
      setMsg('Partner session created!');
      queryClient.invalidateQueries({ queryKey: pendingConfirmationsKey });
    }
  };

  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={handleClick}
        disabled={loading}
        className="rounded-md border border-dashed border-warning/50 bg-warning/5 px-3 py-1.5 text-xs font-medium text-warning transition-colors hover:bg-warning/10 disabled:opacity-50"
      >
        {loading ? 'Creating...' : '⚙ Simulate partner session'}
      </button>
      {msg && <span className="text-xs text-text-muted">{msg}</span>}
    </div>
  );
}
