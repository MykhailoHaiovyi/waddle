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
  status: 'PENDING' | 'CONFIRMED' | 'REJECTED';
  confirmedAt: string | null;
  createdAt: string; // ISO string for client serialization
  partnerName: string;
  partnerAvatar: string | null;
  loggedByMe: boolean;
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
  previewXpEarned: number;
};

export type PendingConfirmation = {
  id: string;
  type: SessionType;
  durationMins: number;
  description: string | null;
  partnerName: string;
  partnerAvatar: string | null;
  previewXpEarned: number;
  createdAt: string;
};

export type ConfirmSessionResult =
  | { ok: true; xpEarned: number; newLevel: number; leveledUp: boolean }
  | { error: string };
