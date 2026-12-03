import { test } from "node:test";
import assert from "node:assert/strict";
import { refusedShare, rhythm } from "./rhythm";

test("intervals, median, longest and the open wait come from the round times", () => {
  const r = rhythm([1000, 900, 600, 500], 1100);
  assert.deepEqual(r.intervals, [100, 300, 100]);
  assert.equal(r.median, 100);
  assert.equal(r.longest, 300);
  assert.equal(r.openWait, 100);
  assert.equal(r.worstAge, 300);
  assert.equal(r.spanSeconds, 600);
});

test("refused share counts every second past the maximum age, open wait included", () => {
  // window 500..1100 = 600 s; intervals 300, 100, 100 and open wait 100; max age 60
  // refused: (300-60) + (100-60) + (100-60) + (100-60) = 360
  assert.equal(refusedShare([1000, 900, 600, 500], 1100, 60), 360 / 600);
  assert.equal(refusedShare([1000, 900, 600, 500], 1100, 1000), 0);
  assert.equal(refusedShare([1000], 1100, 60), null);
});
