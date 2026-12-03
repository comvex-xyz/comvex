import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { REASONS, reasonsOf } from "./reasons";

test("reason bits match the contract source", () => {
  const sol = readFileSync(new URL("../../../contracts/src/ComvexCutoffRegistry.sol", import.meta.url), "utf8");
  const found = [...sol.matchAll(/uint256 public constant (R_[A-Z_]+) = 1 << (\d+);/g)].map((m) => ({ name: m[1], bit: Number(m[2]) }));
  assert.equal(found.length, REASONS.length);
  for (const f of found) assert.equal(REASONS.find((r) => r.name === f.name)?.bit, f.bit, f.name);
});

test("reasonsOf decodes a bitmask", () => {
  assert.deepEqual(
    reasonsOf((1n << 11n) | 1n).map((r) => r.name),
    ["R_FEED_NO_CODE", "R_CODE_MISMATCH"],
  );
  assert.equal(reasonsOf(0n).length, 0);
});
