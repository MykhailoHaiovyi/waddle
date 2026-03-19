export type CalendarDay = {
  date: string; // ISO date 'YYYY-MM-DD'
  label: string; // 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun'
  isToday: boolean;
  active: boolean;
};

export type DashboardStats = {
  xp: number;
  level: number;
  streak: number;
  longestStreak: number;
  isLooking: boolean;
  xpToNextLevel: number;
  totalSessions: number;
  activePartners: number;
  maxPartners: number;
  calendar: CalendarDay[];
};
