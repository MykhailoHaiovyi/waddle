'use client';

import { useState } from 'react';

import { UserBadgeList } from '@/components/achievements/user-badge-list';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';

import { useAchievements } from '@/hooks/achievements/use-achievements';
import { useUserAchievements } from '@/hooks/achievements/use-user-achievements';

import { cn } from '@/lib/utils';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetUserId: string;
  targetUserName: string;
};

export function AchievementsModal({
  open,
  onOpenChange,
  targetUserId,
  targetUserName,
}: Props) {
  const [compare, setCompare] = useState(false);
  const [activeTab, setActiveTab] = useState<'target' | 'mine'>('target');

  const { data: targetBadges, isLoading: loadingTarget } =
    useUserAchievements(targetUserId);
  const { data: myData, isLoading: loadingMine } = useAchievements();

  const handleCompareChange = (checked: boolean) => {
    setCompare(checked);
    if (!checked) setActiveTab('target');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          'flex flex-col gap-0 p-0',
          'max-h-[80vh] w-full border-border',
          'sm:max-w-lg',
          compare && 'sm:max-w-3xl',
        )}
      >
        <DialogHeader className="shrink-0 border-b border-border px-6 py-4">
          <DialogTitle>{targetUserName}&apos;s Achievements</DialogTitle>
          <DialogDescription>
            Badges and milestones earned by {targetUserName}
          </DialogDescription>
        </DialogHeader>

        {/* Mobile tab strip — only visible when compare is on */}
        {compare && (
          <div className="flex shrink-0 border-b border-border sm:hidden">
            <button
              type="button"
              onClick={() => setActiveTab('target')}
              className={cn(
                'flex-1 py-2.5 text-sm font-medium transition-colors',
                activeTab === 'target'
                  ? 'border-b-2 border-teal text-teal'
                  : 'text-text-muted',
              )}
            >
              {targetUserName}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('mine')}
              className={cn(
                'flex-1 py-2.5 text-sm font-medium transition-colors',
                activeTab === 'mine'
                  ? 'border-b-2 border-teal text-teal'
                  : 'text-text-muted',
              )}
            >
              You
            </button>
          </div>
        )}

        {/* Body — scroll container wraps the flex row so divider spans full content height */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="flex min-h-full">
            {/* Left column / mobile active pane — target user */}
            <div
              className={cn(
                compare && activeTab === 'mine' ? 'hidden sm:block' : 'block',
                compare ? 'flex-1' : 'w-full',
              )}
            >
              <div className="p-6">
                {loadingTarget ? (
                  <p className="text-sm text-text-muted">Loading…</p>
                ) : (
                  <UserBadgeList badges={targetBadges ?? []} />
                )}
              </div>
            </div>

            {/* Divider — stretches to full content height via min-h-full on parent */}
            {compare && (
              <div className="hidden w-px shrink-0 bg-border sm:block" />
            )}

            {/* Right column — current user (desktop only; mobile uses tab) */}
            {compare && (
              <div
                className={cn(
                  activeTab === 'mine'
                    ? 'block flex-1 sm:block'
                    : 'hidden sm:block',
                  'flex-1',
                )}
              >
                <div className="p-6">
                  {loadingMine ? (
                    <p className="text-sm text-text-muted">Loading…</p>
                  ) : (
                    <UserBadgeList badges={myData?.badges ?? []} />
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer — always visible */}
        <div className="shrink-0 border-t border-border px-6 py-4">
          <div className="flex items-center gap-2">
            <Checkbox
              id="compare-achievements"
              checked={compare}
              onCheckedChange={(v) => handleCompareChange(Boolean(v))}
            />
            <Label
              htmlFor="compare-achievements"
              className="cursor-pointer text-sm"
            >
              Compare achievements
            </Label>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
