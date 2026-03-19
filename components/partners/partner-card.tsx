'use client';

import { useState, useTransition } from 'react';

import { toast } from 'sonner';

import { AchievementsButton } from '@/components/achievements/achievements-button';
import { OnlineDot } from '@/components/shared/online-dot';
import { TechTag } from '@/components/shared/tech-tag';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';

import { useInvalidate } from '@/hooks/use-invalidate';

import { endPartnership } from '@/lib/actions/partnerships';
import { EXPERIENCE_LABEL, formatTimezone } from '@/lib/constants';
import { cn, initials } from '@/lib/utils';

import type { PartnerCardData } from '@/types';

import { usePresenceStore } from '@/store/presence-store';

import { EndPartnershipDialog } from './end-partnership-dialog';
import { LogSessionModal } from './log-session-modal';

type PartnerCardProps = {
  data: PartnerCardData;
};

export function PartnerCard({ data }: PartnerCardProps) {
  const {
    partnershipId,
    partner,
    sessionCount,
    daysTogether,
    streakCurrent,
    matchScore,
  } = data;
  const onlineUserIds = usePresenceStore((s) => s.onlineUserIds);
  const [showModal, setShowModal] = useState(false);
  const [showEndDialog, setShowEndDialog] = useState(false);
  const [isPending, startTransition] = useTransition();
  const invalidate = useInvalidate();

  function handleConfirmEnd() {
    startTransition(async () => {
      const result = await endPartnership(partnershipId);
      if ('error' in result) {
        toast.error(result.error ?? 'Failed to end partnership');
        setShowEndDialog(false);
        return;
      }
      invalidate.partners();
      invalidate.matches();
      invalidate.dashboard();
      setShowEndDialog(false);
    });
  }

  return (
    <>
      <div className="flex flex-col rounded-xl border border-border bg-surface">
        {/* Header */}
        <div className="flex items-start justify-between p-4">
          <div className="flex items-start gap-3">
            <Avatar className="h-12 w-12 shrink-0">
              <AvatarImage
                src={partner.avatar ?? undefined}
                alt={partner.name ?? ''}
              />
              <AvatarFallback className="bg-duck-blue-bg text-duck-blue text-sm font-bold">
                {initials(partner.name)}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="font-semibold text-[15px] text-foreground leading-tight">
                {partner.name ?? 'Anonymous'}
              </p>
              <p className="text-[11px] text-text-muted mt-0.5">
                {EXPERIENCE_LABEL[partner.experience] ?? partner.experience}
                {partner.timezone && ` · ${formatTimezone(partner.timezone)}`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <AchievementsButton
              targetUserId={partner.id}
              targetUserName={partner.name ?? 'Partner'}
            />
            <span className="text-[17px] font-bold text-teal">
              {matchScore}%
            </span>
          </div>
        </div>

        {/* Online status */}
        <div className="px-4 pb-3">
          <OnlineDot
            lastActiveAt={partner.lastActiveAt}
            isOnline={onlineUserIds.has(partner.id)}
          />
        </div>

        {/* Skills */}
        {partner.skills.length > 0 && (
          <div className="flex flex-wrap gap-1.5 px-4 pb-3">
            {partner.skills.map((name) => (
              <TechTag key={name} name={name} />
            ))}
          </div>
        )}

        <Separator />

        {/* Stats */}
        <div className="grid grid-cols-3 divide-x divide-border py-3">
          <div className="flex flex-col items-center gap-0.5 px-2">
            <span className="text-lg font-bold text-teal">{sessionCount}</span>
            <span className="text-[11px] text-text-muted">Sessions</span>
          </div>
          <div className="flex flex-col items-center gap-0.5 px-2">
            <span className="text-lg font-bold text-duck-blue">
              {daysTogether}
            </span>
            <span className="text-[11px] text-text-muted">Days together</span>
          </div>
          <div className="flex flex-col items-center gap-0.5 px-2">
            <span className="text-lg font-bold text-warning">
              {streakCurrent} 🔥
            </span>
            <span className="text-[11px] text-text-muted">Streak</span>
          </div>
        </div>

        <Separator />

        {/* Currently working on */}
        <div className="px-4 pt-3 pb-2">
          <p className="text-[0.6875rem] uppercase tracking-wide text-text-muted mb-1">
            Currently working on
          </p>
          <p
            className={cn(
              'text-[12px]',
              partner.bio ? 'text-text-dim' : 'text-text-muted italic',
            )}
          >
            {partner.bio ?? 'Nothing shared yet'}
          </p>
        </div>

        {/* Contact */}
        <div className="px-4 pt-1 pb-3">
          <p className="text-[0.6875rem] uppercase tracking-wide text-text-muted mb-1">
            Contact
          </p>
          <p
            className={cn(
              'text-[12px]',
              partner.contactInfo ? 'text-text-dim' : 'text-text-muted italic',
            )}
          >
            {partner.contactInfo ?? 'No contact info added'}
          </p>
        </div>

        <Separator />

        {/* Footer actions */}
        <div className="flex gap-2 p-4 items-center">
          <Button onClick={() => setShowModal(true)} className="flex-1">
            Log Session
          </Button>
          <Button
            variant="outline"
            onClick={() => setShowEndDialog(true)}
            disabled={isPending}
            className="border-danger/40 bg-danger-bg text-danger hover:border-danger/70 hover:bg-danger-bg hover:text-danger"
          >
            {isPending ? '...' : 'End'}
          </Button>
        </div>
      </div>

      <LogSessionModal
        open={showModal}
        onOpenChange={setShowModal}
        partnershipId={partnershipId}
        partnerName={partner.name ?? 'Partner'}
      />

      <EndPartnershipDialog
        open={showEndDialog}
        onOpenChange={setShowEndDialog}
        partnerName={partner.name}
        isPending={isPending}
        onConfirm={handleConfirmEnd}
      />
    </>
  );
}
