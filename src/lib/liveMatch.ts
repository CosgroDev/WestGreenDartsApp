import { finishRoutes } from "./finishRoutes";
import type { Side } from "./dbRows";

// The live scoreboard on the dashboard. Spectators poll for changes; these
// helpers decide which games to show, whether anything changed since the last
// poll, and what each scoreboard says.

/** How long a finished match stays on the dashboard after its last dart. */
export const FINISHED_VISIBLE_MS = 15 * 60 * 1000;
/** Most scoreboards shown at once. */
export const MAX_LIVE_MATCHES = 4;
/** A leg in progress this long after it started was abandoned, not live. */
export const STALE_AFTER_MS = 12 * 60 * 60 * 1000;
const START_SCORE = 501;
const LEGS_TO_FINISH = 2;

/** The columns of a games row needed to choose what to show and spot changes. */
export type LiveGameHead = {
  id: string;
  match_id: string | null;
  status: string;
  revision: number;
  created_at: string;
  completed_at: string | null;
};

/**
 * One game per match: its newest leg. A match is shown while that leg is in
 * progress, and for a short while after it completes so spectators see the result.
 * In-progress matches come first, then the most recently started.
 */
export function pickLiveGames<T extends LiveGameHead>(heads: T[], now: number): T[] {
  const newest = new Map<string, T>();
  for (const head of heads) {
    const key = head.match_id ?? head.id;
    const current = newest.get(key);
    if (!current || head.created_at > current.created_at || (head.created_at === current.created_at && head.id > current.id)) {
      newest.set(key, head);
    }
  }
  return [...newest.values()]
    .filter((head) => head.status === "in_progress" ||
      (head.status === "completed" && head.completed_at !== null &&
        now - Date.parse(head.completed_at) <= FINISHED_VISIBLE_MS))
    .sort((a, b) => Number(b.status === "in_progress") - Number(a.status === "in_progress") ||
      b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id))
    .slice(0, MAX_LIVE_MATCHES);
}

/**
 * Changes whenever a shown game records, undoes or finishes a visit (each bumps
 * its revision), a new leg starts, or a game joins or leaves the board.
 */
export function liveVersion(heads: LiveGameHead[]): string {
  return heads.map((h) => `${h.id}:${h.revision}:${h.status}`).sort().join(",");
}

export type LiveEvent = {
  thrower: string;
  score: number;
  darts: number;
  remaining_after: number;
  is_bust: boolean;
};

export type LiveSide = {
  name: string;
  remaining: number;
  legs: number;
  /** The last visit this leg, or null before the side has thrown. */
  last: { score: number; bust: boolean } | null;
  /** Three-dart average for the current leg. */
  average: number | null;
};

export type LiveMatch = {
  gameId: string;
  fixtureId: string;
  home: boolean;
  fixtureOpponent: string;
  /**
   * live: a leg is being played; between_legs: a leg just ended; finished: the
   * match is over; unfinished: a leg was left in progress long ago.
   */
  state: "live" | "between_legs" | "finished" | "unfinished";
  leg: number;
  throwing: "west" | "opponent" | null;
  /** Checkout route for the side to throw, when they are on a finish. */
  finishHint: string | null;
  winner: "west" | "opponent" | null;
  west: LiveSide;
  opponent: LiveSide;
};

export type LiveMatchInput = {
  gameId: string;
  fixtureId: string;
  home: boolean;
  fixtureOpponent: string;
  status: string;
  westName: string;
  opponentName: string;
  westStarts: boolean;
  /** When this leg was created. */
  startedAt: string;
  now: number;
  /** This leg's visits for both sides, in throw order. */
  events: LiveEvent[];
  /** Winners of the match's completed legs, including this one once it ends. */
  completedWinners: (Side | null)[];
};

function side(name: string, events: LiveEvent[], legs: number): LiveSide {
  const last = events.at(-1);
  const darts = events.reduce((sum, e) => sum + e.darts, 0);
  const points = events.reduce((sum, e) => sum + (e.is_bust ? 0 : e.score), 0);
  return {
    name,
    remaining: last?.remaining_after ?? START_SCORE,
    legs,
    last: last ? { score: last.score, bust: last.is_bust } : null,
    average: darts ? (points / darts) * 3 : null
  };
}

export function buildLiveMatch(input: LiveMatchInput): LiveMatch {
  const westEvents = input.events.filter((e) => e.thrower === "west_green");
  const oppEvents = input.events.filter((e) => e.thrower === "opponent");
  const westLegs = input.completedWinners.filter((w) => w === "west_green").length;
  const oppLegs = input.completedWinners.filter((w) => w === "opponent").length;
  const legsPlayed = westLegs + oppLegs;
  const inProgress = input.status === "in_progress";
  const state = inProgress ? (input.now - Date.parse(input.startedAt) > STALE_AFTER_MS ? "unfinished" : "live")
    : legsPlayed >= LEGS_TO_FINISH ? "finished" : "between_legs";
  const lastThrower = input.events.at(-1)?.thrower;
  const throwing = !inProgress ? null
    : lastThrower ? (lastThrower === "opponent" ? "west" : "opponent")
    : input.westStarts ? "west" : "opponent";
  const west = side(input.westName, westEvents, westLegs);
  const opponent = side(input.opponentName, oppEvents, oppLegs);
  const toThrow = throwing === "west" ? west.remaining : throwing === "opponent" ? opponent.remaining : null;
  const winner = state !== "finished" || westLegs === oppLegs ? null : westLegs > oppLegs ? "west" : "opponent";
  return {
    gameId: input.gameId,
    fixtureId: input.fixtureId,
    home: input.home,
    fixtureOpponent: input.fixtureOpponent,
    state,
    leg: inProgress ? legsPlayed + 1 : Math.max(legsPlayed, 1),
    throwing,
    finishHint: toThrow !== null && toThrow >= 2 && toThrow <= 170 ? finishRoutes[toThrow] ?? null : null,
    winner,
    west,
    opponent
  };
}

/** What the live-matches endpoint returns. */
export type LiveMatchesPayload = {
  version: string;
  /** Null when nothing changed since the version the caller sent. */
  matches: LiveMatch[] | null;
};
