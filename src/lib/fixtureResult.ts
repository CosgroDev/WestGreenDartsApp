import { NIGHT_LENGTH_MS } from "./nextFixture";

export type FixtureResult = "scheduled" | "in_progress" | "win" | "loss" | "draw";

/** A fixture is a night of six singles matches, each played over two legs. */
export const MATCHES_PER_FIXTURE = 6;
export const LEGS_PER_MATCH = 2;

/**
 * Whether the night has finished, whatever was played. Counted from the start
 * time or the latest leg, whichever is later, so a rearranged fixture still
 * gets its full night.
 */
export function nightOver(startsAt: string, legs: { created_at: string }[], now: number): boolean {
  const latest = legs.reduce((max, leg) => Math.max(max, Date.parse(leg.created_at) || 0), Date.parse(startsAt));
  return now - latest > NIGHT_LENGTH_MS;
}

/**
 * Whether a match is still being played. The moment between two legs, when no
 * leg is open, is still in progress. Once the night is over, a match that never
 * got its second leg stands as it was left. Old one-row draws have no winner.
 */
export function matchInProgress(legs: { status: string; winner: string | null }[], over: boolean): boolean {
  if (legs.some((leg) => leg.status === "in_progress")) return true;
  const completed = legs.filter((leg) => leg.status === "completed");
  return !over && completed.length < LEGS_PER_MATCH && !completed.some((leg) => leg.winner === null);
}

/**
 * Where a fixture stands. From the first game added until all six are settled
 * it is in progress, including between games when nobody is throwing. A night
 * that ended short of six is settled on what was played.
 */
export function fixtureResult(
  matches: { inProgress: boolean; westWins: number; oppWins: number }[], over: boolean
): FixtureResult {
  if (!matches.length) return "scheduled";
  if (matches.some((match) => match.inProgress) || (!over && matches.length < MATCHES_PER_FIXTURE)) return "in_progress";
  const difference = matches.reduce((sum, match) => sum + match.westWins - match.oppWins, 0);
  return difference > 0 ? "win" : difference < 0 ? "loss" : "draw";
}
