import type { ExperienceLevel, SessionType } from '@prisma/client';
import { getTimeZones } from '@vvo/tzdb';

export const EXPERIENCE_LEVELS: readonly {
  value: ExperienceLevel;
  label: string;
}[] = [
  { value: 'JUNIOR', label: 'Junior (0-2 years)' },
  { value: 'MID', label: 'Mid-level (2-5 years)' },
  { value: 'SENIOR', label: 'Senior (5+ years)' },
] as const;

export const EXPERIENCE_LABEL: Record<string, string> = {
  JUNIOR: 'Junior',
  MID: 'Mid-level',
  SENIOR: 'Senior',
} satisfies Record<ExperienceLevel, string>;

export const TECH_SKILLS = [
  'React',
  'TypeScript',
  'JavaScript',
  'Node.js',
  'Python',
  'Go',
  'Rust',
  'Java',
  'C#',
  'C++',
  'Vue',
  'Angular',
  'Svelte',
  'Next.js',
  'Remix',
  'GraphQL',
  'PostgreSQL',
  'MySQL',
  'MongoDB',
  'Redis',
  'Docker',
  'Kubernetes',
  'AWS',
  'GCP',
  'Azure',
  'Terraform',
  'Swift',
  'Kotlin',
  'Flutter',
  'React Native',
] as const;

export const GOAL_TYPES = [
  { value: 'LEARNING_TOGETHER', label: 'Learning Together' },
  { value: 'ACCOUNTABILITY', label: 'Accountability' },
  { value: 'PAIR_PROGRAMMING', label: 'Pair Programming' },
  { value: 'CODE_REVIEWS', label: 'Code Reviews' },
] as const;

export const SESSION_TYPES = [
  { value: 'CHECKIN', label: 'Check-in' },
  { value: 'CODE_REVIEW', label: 'Code review' },
  { value: 'LEARNING', label: 'Learning' },
  { value: 'PAIR_PROGRAMMING', label: 'Pair programming' },
] as const satisfies readonly { value: SessionType; label: string }[];

export const SESSION_DURATIONS = [15, 30, 45, 60, 90] as const;

export const XP_VALUES = {
  CHECKIN: 20,
  CODE_REVIEW: 30,
  LEARNING: 40,
  PAIR_PROGRAMMING: 50,
} satisfies Record<SessionType, number>;

export const XP_PER_LEVEL = 1000;

export function xpToLevel(xp: number): number {
  return Math.floor(xp / XP_PER_LEVEL) + 1;
}

export function xpToProgress(xp: number): number {
  return (xp % XP_PER_LEVEL) / XP_PER_LEVEL; // 0–1
}

const _tzdb = getTimeZones();

export const timezones = _tzdb.map((zone) => {
  const h = Math.floor(Math.abs(zone.rawOffsetInMinutes) / 60);
  const m = Math.abs(zone.rawOffsetInMinutes) % 60;
  const sign = zone.rawOffsetInMinutes >= 0 ? '+' : '-';
  const gmt = `GMT${sign}${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  return {
    value: zone.name, // 'Europe/Kyiv'
    label: `(${gmt}) ${zone.name}`,
  };
});

// Maps every IANA alias/legacy name to its canonical name from the timezone database.
// e.g. 'Europe/Kiev' → 'Europe/Kyiv'
const _tzAliasMap = new Map<string, string>(
  _tzdb.flatMap((zone) =>
    zone.group.map((alias) => [alias, zone.name] as const),
  ),
);

export function normalizeTimezone(tz: string): string {
  return _tzAliasMap.get(tz) ?? tz;
}

export function formatTimezone(tz: string): string {
  try {
    const now = new Date();
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      timeZoneName: 'shortOffset',
    });
    const parts = formatter.formatToParts(now);
    const offset = parts.find((p) => p.type === 'timeZoneName')?.value ?? '';
    return `${tz.replace(/_/g, ' ')} (${offset})`;
  } catch {
    return tz;
  }
}
