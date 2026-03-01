'use client';

import { Check, X } from 'lucide-react';
import { useState, useTransition } from 'react';
import { TechTag } from '@/components/shared/tech-tag';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { respondToRequest } from '@/lib/actions/partner-request';
import { formatTimezone } from '@/lib/constants';
import type { IncomingRequest } from '@/types';

type IncomingRequestsProps = {
  requests: IncomingRequest[];
};

const experienceLabel: Record<string, string> = {
  JUNIOR: 'Junior',
  MID: 'Mid-level',
  SENIOR: 'Senior',
};

function initials(name: string | null): string {
  if (!name) return '?';
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export function IncomingRequests({ requests }: IncomingRequestsProps) {
  const [visibleRequests, setVisibleRequests] = useState(requests);
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (visibleRequests.length === 0) return null;

  function handleRespond(requestId: string, action: 'ACCEPTED' | 'DECLINED') {
    setRespondingId(requestId);
    startTransition(async () => {
      await respondToRequest(requestId, action);
      setVisibleRequests((prev) => prev.filter((r) => r.id !== requestId));
      setRespondingId(null);
    });
  }

  return (
    <>
      <div className="flex flex-col gap-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
          Incoming requests · {visibleRequests.length}
        </span>

        {visibleRequests.map((req) => {
          const { sender } = req;
          const isResponding = isPending && respondingId === req.id;

          return (
            <div
              key={req.id}
              className="flex flex-wrap items-center gap-3 rounded-lg border border-teal-border bg-teal-bg p-3.5"
            >
              <Avatar className="h-9 w-9">
                <AvatarImage
                  src={sender.avatar ?? undefined}
                  alt={sender.name ?? ''}
                />
                <AvatarFallback>{initials(sender.name)}</AvatarFallback>
              </Avatar>

              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="font-semibold text-foreground">
                  {sender.name ?? 'Anonymous'}
                </span>

                <span className="text-xs text-text-dim">
                  {experienceLabel[sender.experience] ?? sender.experience}
                  {sender.city && ` · ${sender.city}`}
                  {sender.timezone && ` · ${formatTimezone(sender.timezone)}`}
                </span>

                {sender.skills.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {sender.skills.slice(0, 5).map((s) => (
                      <TechTag key={s.skill.name} name={s.skill.name} />
                    ))}
                  </div>
                )}
              </div>

              <span className="text-2xl font-bold text-teal">
                {req.matchScore}%
              </span>

              <div className="flex gap-2">
                <Button
                  size="sm"
                  disabled={isResponding}
                  onClick={() => handleRespond(req.id, 'ACCEPTED')}
                >
                  <Check className="mr-1 h-4 w-4" />
                  Accept
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  disabled={isResponding}
                  onClick={() => handleRespond(req.id, 'DECLINED')}
                >
                  <X className="mr-1 h-4 w-4" />
                  Decline
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      <Separator />
    </>
  );
}
