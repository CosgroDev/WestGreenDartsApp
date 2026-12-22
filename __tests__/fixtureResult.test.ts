import { fixtureResult, matchInProgress, nightOver } from "@/lib/fixtureResult";

const match = (westWins: number, oppWins: number, inProgress = false) => ({ westWins, oppWins, inProgress });
const leg = (winner: string | null, status = "completed") => ({ winner, status });
const drawn = (n: number) => Array.from({ length: n }, () => match(1, 1));

test("a fixture with no games is scheduled, not drawn", () => {
  expect(fixtureResult([], false)).toBe("scheduled");
});

test("a fixture stays in progress between games until all six are settled", () => {
  expect(fixtureResult([match(0, 0, true)], false)).toBe("in_progress");
  expect(fixtureResult([match(2, 0)], false)).toBe("in_progress");
  expect(fixtureResult([match(2, 0), ...drawn(4)], false)).toBe("in_progress");
  expect(fixtureResult([...drawn(5), match(1, 0, true)], false)).toBe("in_progress");
  expect(fixtureResult([match(2, 0), ...drawn(5)], false)).toBe("win");
});

test("a settled fixture is decided on legs", () => {
  expect(fixtureResult([match(0, 2), ...drawn(5)], false)).toBe("loss");
  expect(fixtureResult([match(2, 0), match(0, 2), ...drawn(4)], false)).toBe("draw");
});

test("a night that ended short of six games is settled on what was played", () => {
  expect(fixtureResult([match(2, 0), match(1, 1)], true)).toBe("win");
  expect(fixtureResult([match(2, 0), match(1, 0, true)], true)).toBe("in_progress");
});

test("a match between its two legs is still in progress", () => {
  expect(matchInProgress([leg("west_green")], false)).toBe(true);
  expect(matchInProgress([leg("west_green"), leg(null, "in_progress")], false)).toBe(true);
  expect(matchInProgress([leg("west_green"), leg("opponent")], false)).toBe(false);
  expect(matchInProgress([leg(null)], false)).toBe(false); // an old one-row draw
  expect(matchInProgress([leg("west_green")], true)).toBe(false);
});

test("the night runs from the start time or the latest leg, whichever is later", () => {
  const now = Date.parse("2026-12-22T22:00:00Z");
  expect(nightOver("2026-12-22T20:00:00Z", [], now)).toBe(false);
  expect(nightOver("2026-12-21T20:00:00Z", [], now)).toBe(true);
  expect(nightOver("2026-12-15T20:00:00Z", [{ created_at: "2026-12-22T21:00:00Z" }], now)).toBe(false);
});
