import { daysUntil, nextFixture } from "@/lib/nextFixture";

const now = new Date("2026-12-22T18:00:00Z");

test("picks the soonest fixture still to come, whatever the order", () => {
  const fixtures = ["2027-01-04T20:00:00Z", "2026-12-21T20:00:00Z", "2026-12-28T20:00:00Z"].map((starts_at) => ({ starts_at }));
  expect(nextFixture(fixtures, now)).toEqual({ starts_at: "2026-12-28T20:00:00Z" });
  expect(nextFixture([{ starts_at: "2026-12-21T20:00:00Z" }], now)).toBeUndefined();
});

test("keeps tonight's fixture after its start time has passed", () => {
  const fixtures = ["2026-12-22T17:30:00Z", "2026-12-28T20:00:00Z"].map((starts_at) => ({ starts_at }));
  expect(nextFixture(fixtures, now)).toEqual({ starts_at: "2026-12-22T17:30:00Z" });
});

test("counts calendar days, not 24-hour blocks", () => {
  expect(daysUntil("2026-12-22T20:00:00Z", now)).toBe("today");
  expect(daysUntil("2026-12-23T09:00:00Z", now)).toBe("tomorrow");
  expect(daysUntil("2026-12-28T20:00:00Z", now)).toBe("in 6 days");
});
