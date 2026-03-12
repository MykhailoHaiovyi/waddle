export const BADGE_CATEGORY_ORDER = [
  'Partnerships',
  'Sessions',
  'Streaks',
  'Level',
  'Profile',
] as const;

export type BadgeCategory = (typeof BADGE_CATEGORY_ORDER)[number];

export const BADGES = [
  // Partnerships
  {
    slug: 'first-match',
    name: 'First Match',
    emoji: '🎯',
    description: 'Connected with your first partner',
    category: 'Partnerships' as BadgeCategory,
  },
  {
    slug: 'duo',
    name: 'Dynamic Duo',
    emoji: '🦆',
    description: 'Have 2 active partners at the same time',
    category: 'Partnerships' as BadgeCategory,
  },
  {
    slug: 'long-haul',
    name: 'Long Haul',
    emoji: '🏔️',
    description: 'Kept a partnership active for 30 days',
    category: 'Partnerships' as BadgeCategory,
  },
  {
    slug: 'veteran',
    name: 'Veteran',
    emoji: '🎖️',
    description: 'Kept a partnership active for 90 days',
    category: 'Partnerships' as BadgeCategory,
  },

  // Sessions
  {
    slug: 'first-session',
    name: 'First Step',
    emoji: '👣',
    description: 'Logged your very first session',
    category: 'Sessions' as BadgeCategory,
  },
  {
    slug: 'fast-start',
    name: 'Fast Start',
    emoji: '⚡',
    description: 'Logged a session within 24h of matching',
    category: 'Sessions' as BadgeCategory,
  },
  {
    slug: 'connected',
    name: 'Connected',
    emoji: '🤝',
    description: 'Completed 10 sessions total',
    category: 'Sessions' as BadgeCategory,
  },
  {
    slug: 'dedicated',
    name: 'Dedicated',
    emoji: '💪',
    description: 'Completed 25 sessions total',
    category: 'Sessions' as BadgeCategory,
  },
  {
    slug: 'centurion',
    name: 'Centurion',
    emoji: '💯',
    description: 'Completed 100 sessions total',
    category: 'Sessions' as BadgeCategory,
  },
  {
    slug: 'reviewer',
    name: 'Code Reviewer',
    emoji: '🔍',
    description: 'Logged 10 code review sessions',
    category: 'Sessions' as BadgeCategory,
  },
  {
    slug: 'teacher',
    name: 'Knowledge Share',
    emoji: '📚',
    description: 'Logged 10 learning sessions',
    category: 'Sessions' as BadgeCategory,
  },
  {
    slug: 'pair-pro',
    name: 'Pair Pro',
    emoji: '👥',
    description: 'Logged 10 pair programming sessions',
    category: 'Sessions' as BadgeCategory,
  },

  // Streaks
  {
    slug: 'on-fire',
    name: 'On Fire',
    emoji: '🔥',
    description: 'Reached a 7-day session streak',
    category: 'Streaks' as BadgeCategory,
  },
  {
    slug: 'committed',
    name: 'Committed',
    emoji: '💎',
    description: 'Reached a 30-day session streak',
    category: 'Streaks' as BadgeCategory,
  },
  {
    slug: 'unstoppable',
    name: 'Unstoppable',
    emoji: '🚀',
    description: 'Reached a 60-day session streak',
    category: 'Streaks' as BadgeCategory,
  },

  // Level
  {
    slug: 'level-5',
    name: 'Rising',
    emoji: '⭐',
    description: 'Reached level 5',
    category: 'Level' as BadgeCategory,
  },
  {
    slug: 'level-10',
    name: 'Expert',
    emoji: '🌟',
    description: 'Reached level 10',
    category: 'Level' as BadgeCategory,
  },
  {
    slug: 'level-20',
    name: 'Legend',
    emoji: '👑',
    description: 'Reached level 20',
    category: 'Level' as BadgeCategory,
  },

  // Profile
  {
    slug: 'complete-profile',
    name: 'All Set',
    emoji: '✅',
    description: 'Completed your full profile',
    category: 'Profile' as BadgeCategory,
  },
  {
    slug: 'early-bird',
    name: 'Early Bird',
    emoji: '🐣',
    description: 'One of the first 100 users to join',
    category: 'Profile' as BadgeCategory,
  },
];
