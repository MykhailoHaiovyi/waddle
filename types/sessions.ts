import type { SessionType } from '@prisma/client';

export type ActivePartner = {
  partnershipId: string;
  partnerId: string;
  partnerName: string;
  partnerAvatar: string | null;
};

export type SessionRow = {
  id: string;
  type: SessionType;
  durationMins: number;
  description: string | null;
  rating: number | null;
  xpEarned: number;
  createdAt: string; // ISO string for client serialization
  partnerName: string;
  partnerAvatar: string | null;
};

export type SessionFormData = {
  partnershipId: string;
  type: SessionType;
  durationMins: number;
  description?: string;
  rating?: number;
};

export type LogSessionResult = {
  pairSession: SessionRow;
  xpEarned: number;
  newXp: number;
  newLevel: number;
  newStreak: number;
  leveledUp: boolean;
};
