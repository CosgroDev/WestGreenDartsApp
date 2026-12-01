import type { GameRow } from "./dbRows";
import { matchKey } from "./matchKey";

/** A league night is six singles matches. */
export const MATCHES_PER_FIXTURE = 6;
/** A match is two legs: 2-0, 1-1 or 0-2 (the scoring RPC refuses a third). */
export const LEGS_PER_MATCH = 2;
/**
 * A night that was short of matches (a no-show, a deleted match) still settles
 * once it is this long past its start time and nothing is being scored.
 * No real night runs this long, so a live fixture never settles early.
 */
export const SHORT_FIXTURE_SETTLES_AFTER_MS = 12 * 60 * 60 * 1000;

export type FixtureStatus = "scheduled" | "in_progress" | "win" | "loss" | "draw";

/** The columns of a leg (a `games` row) the status needs. */
export type FixtureLeg = Pick<GameRow, "status" | "winner" | "match_id" | "west_green_player_id" | "opponent_player">;

/**
 * Whether a match's legs are all played. A match between legs (the first leg
 * won, the second not yet started) is not complete. A completed leg with no
 * winner is a legacy draw marker and settles the match on its own.
 */
export function isMatchComplete(legs: { status: string; winner?: string | null }[]): boolean {
  if (legs.length === 0 || legs.some((g) => g.status !== "completed")) return false;
  return legs.length >= LEGS_PER_MATCH || legs.some((g) => g.winner == null);
}

/** Groups a fixture's legs into matches, keyed like the rest of the app. */
export function groupLegsByMatch<T extends FixtureLeg>(legs: T[]): Map<string, T[]> {
  const matches = new Map<string, T[]>();
  for (const leg of legs) {
    const key = matchKey(leg);
    matches.set(key, [...(matches.get(key) ?? []), leg]);
  }
  return matches;
}

/**
 * A fixture's status from its (non-deleted) legs. It is in progress from its
 * first leg until the night is over: every one of its six matches played, or,
 * for a short night, no leg being scored and the start time long past. Gaps
 * between legs and between matches keep it in progress.
 */
export function fixtureStatus(legs: FixtureLeg[], startsAt: string, now: number): FixtureStatus {
  if (legs.length === 0) return "scheduled";
  if (legs.some((g) => g.status !== "completed")) return "in_progress";

  const matches = [...groupLegsByMatch(legs).values()];
  const fullNight = matches.length >= MATCHES_PER_FIXTURE && matches.every(isMatchComplete);
  const nightOver = now - Date.parse(startsAt) > SHORT_FIXTURE_SETTLES_AFTER_MS;
  if (!fullNight && !nightOver) return "in_progress";

  const wins = legs.filter((g) => g.winner === "west_green").length;
  const losses = legs.filter((g) => g.winner === "opponent").length;
  if (wins > losses) return "win";
  if (losses > wins) return "loss";
  return "draw";
}
