import { fixtureResult } from "@/lib/fixtureResult";

const match = (westWins: number, oppWins: number, status = "completed") => ({ westWins, oppWins, status });

test("a fixture with no games is scheduled, not drawn", () => {
  expect(fixtureResult([])).toBe("scheduled");
});

test("a fixture with a match still being played has no result yet", () => {
  expect(fixtureResult([match(0, 0, "in_progress")])).toBe("in_progress");
  expect(fixtureResult([match(2, 0), match(1, 0, "in_progress")])).toBe("in_progress");
});

test("a settled fixture is decided on legs", () => {
  expect(fixtureResult([match(2, 0), match(1, 1)])).toBe("win");
  expect(fixtureResult([match(0, 2), match(1, 1)])).toBe("loss");
  expect(fixtureResult([match(2, 0), match(0, 2)])).toBe("draw");
});
