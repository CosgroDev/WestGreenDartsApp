import { buildLiveMatch, liveVersion, pickLiveGames, FINISHED_VISIBLE_MS, STALE_AFTER_MS, type LiveGameHead, type LiveMatchInput } from "@/lib/liveMatch";

const NOW = Date.parse("2026-11-30T21:00:00Z");
const ago = (ms: number) => new Date(NOW - ms).toISOString();
const head = (over: Partial<LiveGameHead>): LiveGameHead => ({
  id: "g1", match_id: "m1", status: "in_progress", revision: 0, created_at: ago(60_000), completed_at: null, ...over
});
const visit = (thrower: string, score: number, remaining_after: number, is_bust = false, darts = 3) =>
  ({ thrower, score, darts, remaining_after, is_bust });
const input = (over: Partial<LiveMatchInput>): LiveMatchInput => ({
  gameId: "g1", fixtureId: "f1", home: true, fixtureOpponent: "Red Lion", status: "in_progress",
  westName: "Dale", opponentName: "Steve", westStarts: true, startedAt: ago(60_000), now: NOW,
  events: [], completedWinners: [], ...over
});

describe("pickLiveGames", () => {
  it("shows only the newest leg of each match", () => {
    const legOne = head({ id: "a", status: "completed", created_at: ago(600_000), completed_at: ago(120_000) });
    const legTwo = head({ id: "b", created_at: ago(100_000) });
    expect(pickLiveGames([legOne, legTwo], NOW).map((g) => g.id)).toEqual(["b"]);
  });

  it("keeps a finished match for a while, then drops it", () => {
    const done = head({ status: "completed", completed_at: ago(FINISHED_VISIBLE_MS - 1000) });
    expect(pickLiveGames([done], NOW)).toHaveLength(1);
    expect(pickLiveGames([{ ...done, completed_at: ago(FINISHED_VISIBLE_MS + 1000) }], NOW)).toHaveLength(0);
  });

  it("puts matches in progress before finished ones", () => {
    const done = head({ id: "x", match_id: "m2", status: "completed", created_at: ago(1000), completed_at: ago(500) });
    const live = head({ id: "y", match_id: "m3", created_at: ago(300_000) });
    expect(pickLiveGames([done, live], NOW).map((g) => g.id)).toEqual(["y", "x"]);
  });
});

describe("liveVersion", () => {
  it("changes when a visit is recorded and ignores row order", () => {
    const a = head({ id: "a", match_id: "m1" }), b = head({ id: "b", match_id: "m2" });
    expect(liveVersion([a, b])).toBe(liveVersion([b, a]));
    expect(liveVersion([a, { ...b, revision: 1 }])).not.toBe(liveVersion([a, b]));
    expect(liveVersion([a])).not.toBe(liveVersion([a, b]));
  });
});

describe("buildLiveMatch", () => {
  it("tracks both scores, whose throw it is and the leg average", () => {
    const match = buildLiveMatch(input({ events: [
      visit("west_green", 100, 401), visit("opponent", 60, 441), visit("west_green", 41, 401, true)
    ] }));
    expect(match.state).toBe("live");
    expect(match.west).toMatchObject({ remaining: 401, last: { score: 41, bust: true } });
    expect(match.west.average).toBeCloseTo(50); // a bust counts darts, not points
    expect(match.opponent).toMatchObject({ remaining: 441, last: { score: 60, bust: false }, average: 60 });
    expect(match.throwing).toBe("opponent");
    expect(match.finishHint).toBeNull();
  });

  it("starts with whoever throws first and shows a checkout for the thrower", () => {
    expect(buildLiveMatch(input({ westStarts: false })).throwing).toBe("opponent");
    const onFinish = buildLiveMatch(input({ events: [visit("west_green", 381, 120), visit("opponent", 100, 401)] }));
    expect(onFinish.throwing).toBe("west");
    expect(onFinish.finishHint).toBeTruthy();
  });

  it("counts legs and numbers the current leg", () => {
    expect(buildLiveMatch(input({ completedWinners: ["opponent"] }))).toMatchObject({
      leg: 2, west: { legs: 0 }, opponent: { legs: 1 }
    });
  });

  it("reports the result once the match is over", () => {
    const won = buildLiveMatch(input({ status: "completed", completedWinners: ["west_green", "west_green"] }));
    expect(won).toMatchObject({ state: "finished", winner: "west", throwing: null, finishHint: null, leg: 2 });
    expect(buildLiveMatch(input({ status: "completed", completedWinners: ["west_green", "opponent"] })).winner).toBeNull();
    expect(buildLiveMatch(input({ status: "completed", completedWinners: ["opponent"] })).state).toBe("between_legs");
  });

  it("does not call a long-abandoned leg live", () => {
    expect(buildLiveMatch(input({ startedAt: ago(STALE_AFTER_MS + 1000) })).state).toBe("unfinished");
  });
});
