import {
  fixtureStatus,
  isMatchComplete,
  MATCHES_PER_FIXTURE,
  SHORT_FIXTURE_SETTLES_AFTER_MS,
  type FixtureLeg
} from "@/lib/fixtureStatus";

const NOW = Date.parse("2026-11-30T21:00:00Z");
const STARTED = new Date(NOW - 60 * 60 * 1000).toISOString(); // an hour ago: tonight
const LONG_AGO = new Date(NOW - SHORT_FIXTURE_SETTLES_AFTER_MS - 60_000).toISOString();

const leg = (match: string, winner: FixtureLeg["winner"], status = "completed"): FixtureLeg => ({
  match_id: match, winner, status, west_green_player_id: `p-${match}`, opponent_player: `opp-${match}`
});
/** A finished two-leg match. */
const match = (id: string, first: "west_green" | "opponent", second: "west_green" | "opponent") =>
  [leg(id, first), leg(id, second)];
/** `count` finished matches West Green won 2-0. */
const wonMatches = (count: number) =>
  Array.from({ length: count }, (_, i) => match(`m${i}`, "west_green", "west_green")).flat();

describe("isMatchComplete", () => {
  it("needs both legs played", () => {
    expect(isMatchComplete([leg("m", "west_green")])).toBe(false);
    expect(isMatchComplete(match("m", "west_green", "opponent"))).toBe(true);
  });

  it("is not complete while a leg is being scored", () => {
    expect(isMatchComplete([leg("m", "west_green"), leg("m", null, "in_progress")])).toBe(false);
  });

  it("treats a legacy winnerless leg as a settled draw", () => {
    expect(isMatchComplete([leg("m", null)])).toBe(true);
  });

  it("is not complete with no legs", () => {
    expect(isMatchComplete([])).toBe(false);
  });
});

describe("fixtureStatus", () => {
  it("is scheduled with no games", () => {
    expect(fixtureStatus([], STARTED, NOW)).toBe("scheduled");
  });

  it("is in progress while a leg is being scored", () => {
    expect(fixtureStatus([leg("m0", null, "in_progress")], STARTED, NOW)).toBe("in_progress");
  });

  it("stays in progress between the legs of a match", () => {
    expect(fixtureStatus([leg("m0", "west_green")], STARTED, NOW)).toBe("in_progress");
  });

  it("stays in progress between matches", () => {
    expect(fixtureStatus(wonMatches(3), STARTED, NOW)).toBe("in_progress");
    expect(fixtureStatus(wonMatches(MATCHES_PER_FIXTURE - 1), STARTED, NOW)).toBe("in_progress");
  });

  it("stays in progress with six matches while the last is between legs", () => {
    const legs = [...wonMatches(MATCHES_PER_FIXTURE - 1), leg("last", "opponent")];
    expect(fixtureStatus(legs, STARTED, NOW)).toBe("in_progress");
  });

  it("settles once all six matches are played", () => {
    expect(fixtureStatus(wonMatches(MATCHES_PER_FIXTURE), STARTED, NOW)).toBe("win");
    const lost = Array.from({ length: MATCHES_PER_FIXTURE }, (_, i) => match(`m${i}`, "opponent", "opponent")).flat();
    expect(fixtureStatus(lost, STARTED, NOW)).toBe("loss");
    const drawn = Array.from({ length: MATCHES_PER_FIXTURE }, (_, i) => match(`m${i}`, "west_green", "opponent")).flat();
    expect(fixtureStatus(drawn, STARTED, NOW)).toBe("draw");
  });

  it("settles a short night once it is long past its start", () => {
    expect(fixtureStatus(wonMatches(4), LONG_AGO, NOW)).toBe("win");
    // Even a match abandoned after one leg no longer holds the night open.
    expect(fixtureStatus([...wonMatches(4), leg("x", "opponent")], LONG_AGO, NOW)).toBe("win");
  });

  it("keeps an old night open while a leg is still being scored", () => {
    expect(fixtureStatus([...wonMatches(4), leg("x", null, "in_progress")], LONG_AGO, NOW)).toBe("in_progress");
  });

  it("groups legacy legs without a match_id by player and opponent", () => {
    const legacy = (winner: FixtureLeg["winner"]): FixtureLeg => ({
      match_id: null, winner, status: "completed", west_green_player_id: "p1", opponent_player: "  Steve "
    });
    // Two legs of one legacy match plus five others: six matches, all played.
    const legs = [legacy("west_green"), { ...legacy("west_green"), opponent_player: "steve" }, ...wonMatches(5)];
    expect(fixtureStatus(legs, STARTED, NOW)).toBe("win");
    expect(fixtureStatus(legs.slice(1), STARTED, NOW)).toBe("in_progress");
  });
});
