'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { UserPlus } from 'lucide-react';
import Link from 'next/link';
import { TechTag } from '@/components/shared/tech-tag';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { dashboardStatsKey } from '@/hooks/use-dashboard';
import { suggestedMatchesKey } from '@/hooks/use-matches';
import { sendPartnerRequest } from '@/lib/actions/partner-request';
import { formatTimezone } from '@/lib/constants';
import type { Match } from '@/types';

type SuggestedMatchesProps = {
  matches: Match[];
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

export function SuggestedMatches({ matches }: SuggestedMatchesProps) {
  const queryClient = useQueryClient();

  const connectMutation = useMutation({
    mutationFn: sendPartnerRequest,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: suggestedMatchesKey });
      queryClient.invalidateQueries({ queryKey: dashboardStatsKey });
    },
  });

  return (
    <div>
      {/* Section header */}
      <div className="mb-3.5 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold">Suggested Matches</h3>
          <p className="mt-0.5 text-[11px] text-text-muted">
            Based on your stack and goals
          </p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link href="/matches">See all</Link>
        </Button>
      </div>

      {matches.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface p-6 text-center text-sm text-text-muted">
          No suggestions right now —{' '}
          <Link href="/profile" className="text-teal hover:text-teal-hover">
            update your profile
          </Link>{' '}
          to improve matching.
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {matches.map((match) => {
            const isPending = match.requestStatus === 'PENDING';
            const isAccepted = match.requestStatus === 'ACCEPTED';

            return (
              <div
                key={match.id}
                className="cursor-pointer rounded-lg border border-border bg-surface p-4 transition-colors hover:border-border-hv"
              >
                {/* Header: avatar + name + score */}
                <div className="mb-2.5 flex items-center gap-2.5">
                  <Avatar className="h-9 w-9">
                    <AvatarImage
                      src={match.avatar ?? undefined}
                      alt={match.name ?? ''}
                    />
                    <AvatarFallback className="text-xs">
                      {initials(match.name)}
                    </AvatarFallback>
                  </Avatar>

                  <div className="flex-1">
                    <p className="text-sm font-bold">
                      {match.name ?? 'Anonymous'}
                    </p>
                    <p className="text-[11px] text-text-muted">
                      {match.city && `${match.city} · `}
                      {match.timezone && `${formatTimezone(match.timezone)} · `}
                      {experienceLabel[match.experience] ?? match.experience}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-[17px] font-extrabold text-teal">
                      {match.matchScore}%
                    </p>
                    <p className="text-[10px] text-text-muted">match</p>
                  </div>
                </div>

                {/* Skills */}
                {match.skills.length > 0 && (
                  <div className="mb-3 flex flex-wrap gap-1">
                    {match.skills.slice(0, 4).map((s) => (
                      <TechTag key={s.skillId} name={s.skill.name} />
                    ))}
                  </div>
                )}

                {/* Actions */}
                <div className="flex gap-1.5">
                  <Button
                    size="sm"
                    disabled={
                      isPending || isAccepted || connectMutation.isPending
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      connectMutation.mutate(match.id);
                    }}
                  >
                    <UserPlus className="mr-1 h-3.5 w-3.5" />
                    {isPending
                      ? 'Request Sent'
                      : isAccepted
                        ? 'Connected'
                        : 'Connect'}
                  </Button>
                  <Button variant="outline" size="sm" asChild>
                    <Link href="/matches">View profile</Link>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
