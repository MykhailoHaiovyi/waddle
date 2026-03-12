import { getTimeZones } from '@vvo/tzdb';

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
