/** How long after its start time (or its latest leg) a fixture still counts as tonight's. */
export const NIGHT_LENGTH_MS = 12 * 60 * 60 * 1000;

/**
 * The soonest fixture not yet played, or undefined when none is booked. Tonight's
 * fixture stays after its start time, so it does not vanish before the first game
 * is added. Callers leave out fixtures that already have games.
 */
export function nextFixture<T extends { starts_at: string }>(fixtures: T[], now: Date): T | undefined {
  return fixtures
    .filter((fixture) => Date.parse(fixture.starts_at) > now.getTime() - NIGHT_LENGTH_MS)
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))[0];
}

/** "today", "tomorrow" or "in 6 days", counting calendar days. */
export function daysUntil(startsAt: string, now: Date): string {
  const day = (time: number) => Math.floor(time / 86400000);
  const days = day(Date.parse(startsAt)) - day(now.getTime());
  return days <= 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
}

export const formatFixtureDate = (startsAt: string) =>
  new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
    .format(new Date(startsAt));
