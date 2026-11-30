import assert from "node:assert/strict";
import { test } from "node:test";
import { todayInChapelHill } from "@/server/api/scoring";
import { formatGameDate } from "@/utils/game";

test("daily date changes at Chapel Hill midnight, including the year boundary", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2027-01-01T04:59:59Z") });
  assert.equal(todayInChapelHill(), "2026-12-31");
  t.mock.timers.setTime(new Date("2027-01-01T05:00:00Z").getTime());
  assert.equal(todayInChapelHill(), "2027-01-01");
});

test("daily date respects daylight saving time", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-07-01T03:59:59Z") });
  assert.equal(todayInChapelHill(), "2026-06-30");
  t.mock.timers.setTime(new Date("2026-07-01T04:00:00Z").getTime());
  assert.equal(todayInChapelHill(), "2026-07-01");
});

test("date-only labels keep the prompt's calendar date", () => {
  assert.equal(formatGameDate("2026-11-29"), "November 29, 2026");
  assert.equal(formatGameDate("2027-01-01"), "January 1, 2027");
});
