/**
 * Counts consecutive days with at least one session, going back from today.
 * If today has no session we continue looking backwards (today may not be over yet).
 * Stops at the first day with no session after the initial check.
 */
export function computeStreak(sessionDates: Date[]): number {
  if (sessionDates.length === 0) return 0;

  const dateSet = new Set(
    sessionDates.map((d) => d.toISOString().slice(0, 10)),
  );

  let streak = 0;
  const today = new Date();

  for (let i = 0; i < 365; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    if (dateSet.has(d.toISOString().slice(0, 10))) {
      streak++;
    } else if (i > 0) {
      break;
    }
  }

  return streak;
}
