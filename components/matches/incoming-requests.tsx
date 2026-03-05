'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Check, X } from 'lucide-react';
import { useState, useTransition } from 'react';
import { TechTag } from '@/components/shared/tech-tag';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { activePartnersQueryKey } from '@/hooks/use-active-partners';
import { matchesQueryKey } from '@/hooks/use-matches';
import { requestCountQueryKey, requestsQueryKey } from '@/hooks/use-requests';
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
  const queryClient = useQueryClient();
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
      queryClient.invalidateQueries({ queryKey: requestsQueryKey });
      queryClient.invalidateQueries({ queryKey: requestCountQueryKey });
      queryClient.invalidateQueries({ queryKey: matchesQueryKey });
      if (action === 'ACCEPTED') {
        queryClient.invalidateQueries({ queryKey: activePartnersQueryKey });
      }
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
        Incoming requests · {visibleRequests.length}
      </span>

      {visibleRequests.map((req) => {
        const { sender } = req;
        const isResponding = isPending && respondingId === req.id;

        return (
          <Card key={req.id} className="border-teal-border bg-teal-bg">
            <CardContent className="flex flex-col gap-3 p-4">
              {/* Header */}
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <Avatar className="h-12 w-12">
                    <AvatarImage
                      src={sender.avatar ?? undefined}
                      alt={sender.name ?? ''}
                    />
                    <AvatarFallback>{initials(sender.name)}</AvatarFallback>
                  </Avatar>

                  <div className="flex flex-col">
                    <span className="font-semibold text-foreground">
                      {sender.name ?? 'Anonymous'}
                    </span>
                    <span className="text-xs text-text-dim">
                      {experienceLabel[sender.experience] ?? sender.experience}
                      {sender.city && ` · ${sender.city}`}
                      {sender.timezone &&
                        ` · ${formatTimezone(sender.timezone)}`}
                    </span>
                  </div>
                </div>

                <span className="text-2xl font-bold text-teal">
                  {req.matchScore}%
                </span>
              </div>

              {/* Skills */}
              {sender.skills.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {sender.skills.slice(0, 5).map((s) => (
                    <TechTag key={s.skill.name} name={s.skill.name} />
                  ))}
                </div>
              )}

              <Separator />

              {/* Footer */}
              <div className="flex items-center justify-end gap-2">
                <Button
                  variant="ghost"
                  className="cursor-pointer"
                  disabled={isResponding}
                  onClick={() => handleRespond(req.id, 'DECLINED')}
                >
                  <X className="mr-1 h-4 w-4" />
                  Decline
                </Button>

                <Button
                  className="cursor-pointer"
                  disabled={isResponding}
                  onClick={() => handleRespond(req.id, 'ACCEPTED')}
                >
                  <Check className="mr-1 h-4 w-4" />
                  Accept
                </Button>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
