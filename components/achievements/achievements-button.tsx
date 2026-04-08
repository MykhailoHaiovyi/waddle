'use client';

import { useState } from 'react';

import { Trophy } from 'lucide-react';

import { AchievementsModal } from '@/components/achievements/achievements-modal';
import { Button } from '@/components/ui/button';

import { userAchievementsPrefetchConfig } from '@/hooks/achievements/use-user-achievements';
import { useNavPrefetch } from '@/hooks/ui/use-nav-prefetch';

import { Tooltip, TooltipContent, TooltipTrigger } from '../ui/tooltip';

type Props = {
  targetUserId: string;
  targetUserName: string;
};

export function AchievementsButton({ targetUserId, targetUserName }: Props) {
  const [open, setOpen] = useState(false);
  const prefetchKey = `achievements:${targetUserId}`;
  const prefetch = useNavPrefetch({
    [prefetchKey]: userAchievementsPrefetchConfig(targetUserId),
  });
  const handlers = prefetch(prefetchKey);

  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            className="size-8 cursor-pointer text-text-muted hover:text-background"
            onPointerEnter={handlers.onPointerEnter}
            onPointerLeave={
              handlers.onPointerLeave as React.PointerEventHandler
            }
            onPointerDown={handlers.onPointerDown}
            onClick={() => setOpen(true)}
            aria-label={`View ${targetUserName}'s achievements`}
          >
            <Trophy className="size-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          <p>Show achievements</p>
        </TooltipContent>
      </Tooltip>

      {open && (
        <AchievementsModal
          open={open}
          onOpenChange={setOpen}
          targetUserId={targetUserId}
          targetUserName={targetUserName}
        />
      )}
    </>
  );
}
