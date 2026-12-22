export type FixtureResult = "scheduled" | "in_progress" | "win" | "loss" | "draw";

/**
 * Where a fixture stands. Level at nil-nil before anyone has finished is not a
 * draw: a result only exists once every match added so far is settled.
 */
export function fixtureResult(matches: { status: string; westWins: number; oppWins: number }[]): FixtureResult {
  if (!matches.length) return "scheduled";
  if (matches.some((match) => match.status === "in_progress")) return "in_progress";
  const difference = matches.reduce((sum, match) => sum + match.westWins - match.oppWins, 0);
  return difference > 0 ? "win" : difference < 0 ? "loss" : "draw";
}
