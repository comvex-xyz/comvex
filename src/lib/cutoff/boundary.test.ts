import { test } from "node:test";
import assert from "node:assert/strict";
import { encodeAbiParameters, encodeErrorResult, keccak256, type Abi, type Hex } from "viem";
import artifacts from "../contracts/artifacts.json";
import { CLOCK_ADDRESS, canonicalJson, hashReport, runBoundary, validateInput, type Env } from "./boundary";

/*
 * runBoundary against a stand-in node: it answers getBlockByNumber, latestRoundData, getCode, the clock probe and the gate
 * call by applying the same rule the gate has to the block time in the override. This tests the request shapes and the
 * judging; the real node is exercised by the forge fork tests and the end-to-end run.
 */
const GATE_ABI = artifacts.contracts.ComvexPriceGate.abi as Abi;
const FEED: Hex = "0x78F3556b67E17Df817D51Ef5a990cDaF09E8d3A9";
const UPDATED = 1_800_000_000;
const HEAD_TIME = UPDATED + 1000;
const hex = (n: number | bigint) => `0x${n.toString(16)}`;

type Opts = { offByOne?: boolean; ignoreOverride?: boolean; refuseAll?: boolean };

function node(opts: Opts = {}) {
  const seen: { method: string; params: unknown[] }[] = [];
  const batch: Env["batch"] = async (calls) => {
    seen.push(...calls);
    return calls.map((c) => {
      if (c.method === "eth_getBlockByNumber") return { result: { number: hex(123), timestamp: hex(HEAD_TIME) } };
      if (c.method === "eth_getCode") return { result: "0x6001" };
      const [call, , , blockOv] = c.params as [{ to: string; data: string }, string, unknown, { time?: string } | undefined];
      const time = blockOv?.time && !opts.ignoreOverride ? Number(BigInt(blockOv.time)) : HEAD_TIME;
      if (call.to.toLowerCase() === FEED.toLowerCase())
        return { result: encodeAbiParameters([{ type: "uint80" }, { type: "int256" }, { type: "uint256" }, { type: "uint256" }, { type: "uint80" }], [7n, 3000_00000000n, BigInt(UPDATED), BigInt(UPDATED), 7n]) };
      if (call.to === CLOCK_ADDRESS) return { result: encodeAbiParameters([{ type: "uint256" }], [BigInt(time)]) };
      const age = time - UPDATED;
      const limit = 60 - (opts.offByOne ? 1 : 0);
      if (opts.refuseAll || age > limit) return { error: { code: 3, message: "execution reverted", data: encodeErrorResult({ abi: GATE_ABI, errorName: "StalePrice", args: [BigInt(age), 60n] }) } };
      return { result: encodeAbiParameters([{ type: "int256" }, { type: "uint256" }, { type: "uint256" }], [1n, BigInt(UPDATED), BigInt(age)]) };
    });
  };
  const env: Env = {
    chainId: 4663,
    gateAddress: null,
    gateRuntime: artifacts.contracts.ComvexPriceGate.runtime as Hex,
    gateOverrideAddress: "0x000000000000000000000000000000000000c0de",
    candidateOverrideAddress: "0x000000000000000000000000000000000000ca4d",
    gateAbi: GATE_ABI,
    batch,
    now: () => new Date("2026-12-03T00:00:00Z"),
  };
  return { env, seen };
}

test("a correct gate passes 59 / 60 / 61 and the live case, with the clock moved per case", async () => {
  const { env, seen } = node();
  const out = await runBoundary({ feed: FEED, maxAge: 60, target: { kind: "gate" } }, env);
  const r = out.report;
  assert.deepEqual(r.cases.map((c) => [c.offset, c.age, c.accepted, c.expected]), [
    [59, 59, true, true],
    [60, 60, true, true],
    [61, 61, false, false],
  ]);
  assert.equal(r.cases[2].revert?.name, "StalePrice");
  assert.equal(r.live.age, 1000);
  assert.equal(r.live.accepted, false);
  assert.equal(r.acceptedBits, 0b011);
  assert.equal(r.expectedBits, 0b011);
  assert.equal(r.passed, true);
  assert.equal(r.target.placedWithOverride, true);
  assert.equal(r.target.codeHash, keccak256(env.gateRuntime));
  // every case call carries the code override and a block-time override at updatedAt + offset, at one pinned block
  const caseCalls = seen.filter((c) => c.method === "eth_call" && (c.params[0] as { to: string }).to === env.gateOverrideAddress);
  assert.equal(caseCalls.length, 4);
  assert.ok(caseCalls.every((c) => c.params[1] === "0x7b"));
  assert.deepEqual(caseCalls.slice(0, 3).map((c) => (c.params[3] as { time: string }).time), [hex(UPDATED + 59), hex(UPDATED + 60), hex(UPDATED + 61)]);
  assert.ok(caseCalls.every((c) => (c.params[2] as Record<string, { code: string }>)[env.gateOverrideAddress].code === env.gateRuntime));
  assert.equal(out.reportHash, hashReport(canonicalJson(r)));
  assert.equal(out.requests.length, seen.length);
});

test("an off-by-one guard is caught at the cutoff", async () => {
  const { env } = node({ offByOne: true });
  const r = (await runBoundary({ feed: FEED, maxAge: 60, target: { kind: "gate" } }, env)).report;
  assert.equal(r.cases[1].accepted, false);
  assert.equal(r.cases[1].pass, false);
  assert.equal(r.passed, false);
});

test("a node that ignores the block-time override is refused instead of judged", async () => {
  const { env } = node({ ignoreOverride: true });
  await assert.rejects(runBoundary({ feed: FEED, maxAge: 60, target: { kind: "gate" } }, env), /ignored the block-time override/);
});

test("a deployed target without code is refused before any case runs", async () => {
  const { env } = node();
  const env2: Env = { ...env, batch: async (calls) => (await env.batch(calls)).map((a, i) => (calls[i].method === "eth_getCode" ? { result: "0x" } : a)) };
  await assert.rejects(runBoundary({ feed: FEED, maxAge: 60, target: { kind: "address", address: "0x00000000000000000000000000000000000000aa", callData: "0x12345678", mode: 0 } }, env2), /no contract/);
});

test("inputs are checked", () => {
  assert.equal(validateInput({ feed: FEED, maxAge: 60, target: { kind: "gate" } }), null);
  assert.match(validateInput({ feed: FEED, maxAge: 0, target: { kind: "gate" } }) ?? "", /Maximum age/);
  assert.match(validateInput({ feed: FEED, maxAge: 60, offsets: [1, 2, 3, 4, 5, 6, 7, 8, 9], target: { kind: "gate" } }) ?? "", /cases/);
  assert.match(validateInput({ feed: FEED, maxAge: 60, target: { kind: "address", address: "0x00000000000000000000000000000000000000aa", callData: "0x12", mode: 0 } }) ?? "", /Call data/);
  assert.match(validateInput({ feed: FEED, maxAge: 60, target: { kind: "bytecode", runtime: "0x", callData: "0x12345678", mode: 0 } }) ?? "", /Runtime/);
});
