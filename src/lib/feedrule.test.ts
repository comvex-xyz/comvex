import { test } from "node:test";
import assert from "node:assert/strict";
import { updateRule } from "./feedrule";
import { ETH_USD_FEED, feedByAddress } from "../config/feeds";

test("the ETH/USD update rule follows the feed config: 0.5% deviation, 24 h heartbeat", () => {
  const f = feedByAddress(ETH_USD_FEED);
  assert.ok(f);
  assert.equal(updateRule(f.deviation, f.heartbeat), "a 0.5% move or once a day");
});

test("other heartbeats are written in hours or seconds", () => {
  assert.equal(updateRule(1, 3600), "a 1% move or every 1 h");
  assert.equal(updateRule(0.25, 90), "a 0.25% move or every 90 s");
});
