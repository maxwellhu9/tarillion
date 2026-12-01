import assert from "node:assert/strict";
import { test } from "node:test";
import { remainingAt } from "@/components/dive/use-seconds-left";

test("time left counts down from what the server sent", () => {
  assert.equal(remainingAt(20, 1000, 1000), 20);
  assert.equal(remainingAt(20, 1000, 6000), 15);
  assert.equal(remainingAt(3, 0, 10_000), 0);
});
