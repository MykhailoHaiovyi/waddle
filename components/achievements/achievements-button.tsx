'use client';

import { useState } from 'react';

import { Trophy } from 'lucide-react';

import { AchievementsModal } from '@/components/achievements/achievements-modal';
import { Button } from '@/components/ui/button';

import { useNavPrefetch } from '@/hooks/use-nav-prefetch';
import { userAchievementsPrefetchConfig } from '@/hooks/use-user-achievements';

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
      <Button
        variant="ghost"
        size="icon"
        className="size-8 cursor-pointer text-text-muted hover:text-background"
        onPointerEnter={handlers.onPointerEnter}
        onPointerLeave={handlers.onPointerLeave as React.PointerEventHandler}
        onPointerDown={handlers.onPointerDown}
        onClick={() => setOpen(true)}
        aria-label={`View ${targetUserName}'s achievements`}
      >
        <Trophy className="size-4" />
      </Button>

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
