import type {
  ExperienceLevel,
  GoalType,
  PartnershipStatus,
  RequestStatus,
  SessionType,
} from "@prisma/client";

// ─── Partner Request Error Codes ──────────────────────────────

export type PartnerRequestErrorCode =
  | 'SENDER_AT_MAX_PARTNERS'
  | 'RECEIVER_AT_MAX_PARTNERS'
  | 'UNAUTHORIZED'
  | 'SELF_REQUEST'
  | 'UNKNOWN';

// ─── User ─────────────────────────────────────────────────────

export type User = {
  id: string;
  githubId: string;
  name: string;
  email: string | null;
  avatar: string | null;
  city: string | null;
  timezone: string | null;
  bio: string | null;
  experience: ExperienceLevel;
  contactInfo: string | null;
  xp: number;
  level: number;
  streak: number;
  lastActiveAt: Date | null;
  isLooking: boolean;
  onboardingCompleted: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type UserWithRelations = User & {
  skills: Array<{ skillId: string; skill: { id: string; name: string } }>;
  goals: Array<{ goal: GoalType }>;
  badges: Array<{ badge: Badge; earnedAt: Date }>;
};

// ─── Match ────────────────────────────────────────────────────

export type Match = UserWithRelations & {
  matchScore: number;
  requestStatus: RequestStatus | null;
};

// ─── PairSession ──────────────────────────────────────────────

export type PairSession = {
  id: string;
  partnershipId: string;
  loggedById: string;
  type: SessionType;
  durationMins: number;
  description: string | null;
  rating: number | null;
  xpEarned: number;
  createdAt: Date;
};

export type PairSessionWithUser = PairSession & {
  loggedBy: Pick<User, "id" | "name" | "avatar">;
};

// ─── Notification ─────────────────────────────────────────────

export type NotificationType =
  | "REQUEST_SENT"
  | "REQUEST_ACCEPTED"
  | "REQUEST_DECLINED"
  | "PARTNERSHIP_ENDED"
  | "SESSION_LOGGED"
  | "SESSION_CONFIRMATION_REQUEST"
  | "SESSION_CONFIRMED"
  | "SESSION_REJECTED"
  | "BADGE_EARNED"
  | "STREAK_NUDGE";

export type Notification = {
  id: string;
  userId: string;
  type: NotificationType;
  message: string;
  read: boolean;
  relatedId: string | null;
  createdAt: string;
};

// ─── My Partners page ─────────────────────────────────────────

export type PartnerCardData = {
  partnershipId: string;
  partner: {
    id: string;
    name: string | null;
    avatar: string | null;
    timezone: string | null;
    experience: string;
    bio: string | null;
    contactInfo: string | null;
    skills: string[];
    lastActiveAt: string | null;
  };
  sessionCount: number;
  daysTogether: number;
  streakCurrent: number;
  matchScore: number;
};

export type MyPartnersData = {
  partners: PartnerCardData[];
  maxPartners: number;
};

// ─── Partnership ──────────────────────────────────────────────

export type Partnership = {
  id: string;
  user1Id: string;
  user2Id: string;
  status: PartnershipStatus;
  requestId: string | null;
  startedAt: Date;
  endedAt: Date | null;
};

export type PartnershipWithUsers = Partnership & {
  user1: Pick<User, "id" | "name" | "avatar" | "experience" | "timezone">;
  user2: Pick<User, "id" | "name" | "avatar" | "experience" | "timezone">;
  sessions: PairSession[];
};

// ─── Incoming Request ────────────────────────────────────────

export type IncomingRequest = {
  id: string;
  matchScore: number;
  sender: {
    id: string;
    name: string | null;
    avatar: string | null;
    city: string | null;
    timezone: string | null;
    experience: ExperienceLevel;
    skills: Array<{ skill: { name: string } }>;
  };
};

// ─── Badge ────────────────────────────────────────────────────

export type Badge = {
  id: string;
  slug: string;
  name: string;
  description: string;
  emoji: string;
};

export type UserBadge = {
  badge: Badge;
  earnedAt: Date;
};

// ─── Achievements ─────────────────────────────────────────────

export type BadgeWithEarned = {
  slug: string;
  name: string;
  emoji: string;
  description: string;
  category: string;
  earnedAt: string | null; // ISO string, null = not yet earned
};

export type AchievementsPageData = {
  badges: BadgeWithEarned[];
  xp: number;
  level: number;
  streak: number;
  longestStreak: number;
  totalSessions: number;
  earnedCount: number;
};

export type AchievementsPreviewData = {
  xp: number;
  level: number;
  earnedCount: number;
};

// ─── Profile (shared by server action, hook, and form) ───────

export type ProfileUser = {
  id: string;
  name: string | null;
  image: string | null;
  bio: string | null;
  experience: string;
  timezone: string | null;
  contactInfo: string | null;
  isLooking: boolean;
  xp: number;
  maxPartners: number;
  activePartnersCount: number;
  skills: Array<{ skill: { name: string } }>;
  goals: Array<{ goal: string }>;
  accounts: Array<{ provider: string; providerAccountId: string }>;
};
