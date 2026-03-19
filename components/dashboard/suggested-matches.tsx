'use client';

import Link from 'next/link';

import { useMutation } from '@tanstack/react-query';
import { UserPlus } from 'lucide-react';
import { toast } from 'sonner';

import { TechTag } from '@/components/shared/tech-tag';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button, buttonVariants } from '@/components/ui/button';

import { useInvalidate } from '@/hooks/use-invalidate';
import { matchesPrefetchConfig } from '@/hooks/use-matches';
import { useNavPrefetch } from '@/hooks/use-nav-prefetch';

import { sendPartnerRequest } from '@/lib/actions/partner-requests';
import { EXPERIENCE_LABEL, formatTimezone } from '@/lib/constants';
import { initials } from '@/lib/utils';

import type { Match } from '@/types';

type SuggestedMatchesProps = {
  matches: Match[];
  viewerAtCapacity: boolean;
};

export function SuggestedMatches({
  matches,
  viewerAtCapacity,
}: SuggestedMatchesProps) {
  const invalidate = useInvalidate();

  const connectMutation = useMutation({
    mutationFn: ({ id }: { id: string; score: number }) =>
      sendPartnerRequest(id),
    onSuccess: async (result) => {
      if ('error' in result) {
        toast.error(result.error ?? 'Failed to send request');
        return;
      }
      await Promise.all([
        invalidate.matches(),
        invalidate.requests(),
        invalidate.dashboard(),
        ...('autoMatched' in result && result.autoMatched
          ? [invalidate.partners()]
          : []),
      ]);
    },
  });

  const getPrefetchProps = useNavPrefetch({
    matches: matchesPrefetchConfig,
  });

  return (
    <div>
      {/* Section header */}
      <div className="mb-3.5 flex items-center justify-between">
        <div>
          <h3 className="font-bold md:text-sm">Suggested Matches</h3>
          <p className="mt-0.5 text-xs text-text-muted md:text-[11px]">
            Based on your stack and goals
          </p>
        </div>
        <Link
          className={buttonVariants({ variant: 'outline', size: 'sm' })}
          href="/matches"
          {...getPrefetchProps('matches')}
        >
          See all
        </Link>
      </div>

      {viewerAtCapacity ? (
        <div className="rounded-lg border border-border bg-surface p-6 text-center text-sm text-text-muted">
          You've reached your partner limit.{' '}
          <Link href="/partner" className="text-teal hover:text-teal-hover">
            View your partners
          </Link>
          .
        </div>
      ) : matches.length === 0 ? (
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
                <div className="mb-2.5 flex items-center gap-3">
                  <Avatar className="h-11 w-11 md:h-9 md:w-9">
                    <AvatarImage
                      src={match.avatar ?? undefined}
                      alt={match.name ?? ''}
                    />
                    <AvatarFallback className="text-sm md:text-xs">
                      {initials(match.name)}
                    </AvatarFallback>
                  </Avatar>

                  <div className="flex-1">
                    <p className="font-bold">{match.name ?? 'Anonymous'}</p>
                    <p className="text-xs text-text-muted md:text-[11px]">
                      {match.city && `${match.city} · `}
                      {match.timezone && `${formatTimezone(match.timezone)} · `}
                      {EXPERIENCE_LABEL[match.experience] ?? match.experience}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-xl font-extrabold text-teal md:text-[17px]">
                      {match.matchScore}%
                    </p>
                    <p className="text-[11px] text-text-muted md:text-[10px]">
                      match
                    </p>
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
                      connectMutation.mutate({
                        id: match.id,
                        score: match.matchScore,
                      });
                    }}
                  >
                    <UserPlus className="mr-1 h-3.5 w-3.5" />
                    {isPending
                      ? 'Request Sent'
                      : isAccepted
                        ? 'Connected'
                        : 'Connect'}
                  </Button>
                  {/* <Button variant="outline" size="sm" asChild>
                    <Link href="/matches">View profile</Link>
                  </Button> */}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
