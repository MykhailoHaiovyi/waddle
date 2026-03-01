'use client';

import { UserPlus, X } from 'lucide-react';
import { OnlineDot } from '@/components/shared/online-dot';
import { TechTag } from '@/components/shared/tech-tag';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { formatTimezone, GOAL_TYPES } from '@/lib/constants';
import type { Match } from '@/types';

type MatchCardProps = {
  match: Match;
  onConnect: (id: string) => void;
  onSkip: (id: string) => void;
  onSimulateRequest?: (id: string) => void;
  isConnecting: boolean;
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

const experienceLabel: Record<string, string> = {
  JUNIOR: 'Junior',
  MID: 'Mid-level',
  SENIOR: 'Senior',
};

const goalLabel = new Map(GOAL_TYPES.map((g) => [g.value, g.label]));

function connectLabel(status: string | null) {
  if (status === 'PENDING') return 'Request Sent';
  if (status === 'ACCEPTED') return 'Connected';
  return 'Connect';
}

export function MatchCard({
  match,
  onConnect,
  onSkip,
  onSimulateRequest,
  isConnecting,
}: MatchCardProps) {
  const isPending = match.requestStatus === 'PENDING';
  const isAccepted = match.requestStatus === 'ACCEPTED';
  const connectDisabled = isPending || isAccepted || isConnecting;

  return (
    <Card className="border-border">
      <CardContent className="flex flex-col gap-3 p-4">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <Avatar className="h-12 w-12">
              <AvatarImage
                src={match.avatar ?? undefined}
                alt={match.name ?? ''}
              />
              <AvatarFallback>{initials(match.name)}</AvatarFallback>
            </Avatar>

            <div className="flex flex-col">
              <span className="font-semibold text-foreground">
                {match.name ?? 'Anonymous'}
              </span>
              <span className="text-xs text-text-dim">
                {experienceLabel[match.experience] ?? match.experience}
                {match.timezone && ` · ${formatTimezone(match.timezone)}`}
              </span>
            </div>
          </div>

          <span className="text-2xl font-bold text-teal">
            {match.matchScore}%
          </span>
        </div>

        {/* Bio */}
        {match.bio && (
          <p className="text-sm italic text-text-dim">{match.bio}</p>
        )}

        {/* Goals */}
        {match.goals.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {match.goals.map((g) => (
              <Badge
                key={g.goal}
                variant="outline"
                className="text-teal border-teal/30"
              >
                {goalLabel.get(g.goal) ?? g.goal}
              </Badge>
            ))}
          </div>
        )}

        {/* Skills */}
        {match.skills.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {match.skills.map((s) => (
              <TechTag key={s.skillId} name={s.skill.name} />
            ))}
          </div>
        )}

        <Separator />

        {/* Footer */}
        <div className="flex items-center justify-between">
          <OnlineDot lastActiveAt={match.lastActiveAt as string | null} />

          <div className="flex gap-2">
            {!!onSimulateRequest && (
              <Button
                variant="ghost"
                size="sm"
                className="border border-dashed border-warning text-warning text-xs"
                onClick={() => onSimulateRequest(match.id)}
              >
                Test: request from them
              </Button>
            )}

            <Button variant="ghost" onClick={() => onSkip(match.id)}>
              <X className="mr-1 h-4 w-4" />
              Skip
            </Button>

            <Button
              disabled={connectDisabled}
              onClick={() => onConnect(match.id)}
            >
              <UserPlus className="mr-1 h-4 w-4" />
              {connectLabel(match.requestStatus)}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
