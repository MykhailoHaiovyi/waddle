import { type ClassValue, clsx } from 'clsx';
import { DateTime } from 'luxon';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRelativeTime(iso: string): string {
  // Supabase realtime payloads omit timezone — assume UTC if no offset present
  const normalized = /[Z+]/.test(iso) ? iso : `${iso}Z`;
  const dt = DateTime.fromISO(normalized);
  return dt.toRelative({ locale: 'en' }) ?? dt.toFormat('MMM d');
}

export function initials(name: string | null | undefined): string {
  if (!name) return '?';
  return name
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}
