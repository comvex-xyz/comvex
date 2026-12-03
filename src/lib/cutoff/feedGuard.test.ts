import { test } from "node:test";
import assert from "node:assert/strict";
import { ALL_FEEDS, MAX_FEEDS_PER_READ, allowedFeeds } from "./feedGuard";
import { FEEDS, ETH_USD_FEED, isKnownFeed } from "../../config/feeds";

const FAKE = "0x1111111111111111111111111111111111111111";

test("a fake emitter is never read as a feed", () => {
  assert.equal(isKnownFeed(FAKE), false);
  assert.deepEqual(allowedFeeds([{ address: FAKE }]), []);
});

test("a caller cannot rename a known feed", () => {
  const out = allowedFeeds([{ address: ETH_USD_FEED.toLowerCase(), label: "FAKE / USD", description: "FAKE / USD" } as never]);
  assert.equal(out.length, 1);
  assert.equal(out[0].label, "ETH / USD");
  assert.equal(out[0].address, ETH_USD_FEED);
});

test("repeats are dropped and the list is capped", () => {
  const many = Array.from({ length: 200 }, (_, i) => FEEDS[i % FEEDS.length]);
  const out = allowedFeeds([...many, { address: FAKE }]);
  assert.ok(out.length <= MAX_FEEDS_PER_READ);
  assert.equal(new Set(out.map((f) => f.address)).size, out.length);
  assert.equal(ALL_FEEDS.length, FEEDS.length);
});
