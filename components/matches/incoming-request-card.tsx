'use client';

import { useTransition } from 'react';

import { Check, X } from 'lucide-react';

import { AchievementsButton } from '@/components/achievements/achievements-button';
import { TechTag } from '@/components/shared/tech-tag';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';

import { EXPERIENCE_LABEL, formatTimezone } from '@/lib/constants';
import { initials } from '@/lib/utils';

import type { IncomingRequest } from '@/types';

type IncomingRequestCardProps = {
  request: IncomingRequest;
  onRespond: (
    requestId: string,
    action: 'ACCEPTED' | 'DECLINED',
  ) => Promise<void>;
};

export function IncomingRequestCard({
  request,
  onRespond,
}: IncomingRequestCardProps) {
  const { sender } = request;
  const [isResponding, startTransition] = useTransition();

  return (
    <Card className="border-teal-border bg-teal-bg">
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
                {EXPERIENCE_LABEL[sender.experience] ?? sender.experience}
                {sender.city && ` · ${sender.city}`}
                {sender.timezone && ` · ${formatTimezone(sender.timezone)}`}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <AchievementsButton
              targetUserId={sender.id}
              targetUserName={sender.name ?? 'User'}
            />
            <span className="text-2xl font-bold text-teal">
              {request.matchScore}%
            </span>
          </div>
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
            onClick={() =>
              startTransition(() => onRespond(request.id, 'DECLINED'))
            }
          >
            <X className="mr-1 h-4 w-4" />
            Decline
          </Button>

          <Button
            className="cursor-pointer"
            disabled={isResponding}
            onClick={() =>
              startTransition(() => onRespond(request.id, 'ACCEPTED'))
            }
          >
            <Check className="mr-1 h-4 w-4" />
            Accept
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
