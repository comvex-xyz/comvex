import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { verifyDeployment } from "./verify-lib.mjs";

const A = (n) => `0x${n.toString(16).padStart(40, "0")}`;
const REG = A(0x1d3);
const GATE = A(0x1d4);
const TX1 = `0x${"ab".repeat(32)}`;
const TX2 = `0x${"cd".repeat(32)}`;
const ART = JSON.parse(readFileSync(new URL("../src/lib/contracts/artifacts.json", import.meta.url), "utf8")).contracts;
const W = (n) => `0x${n.toString(16).padStart(64, "0")}`;

function chain(over = {}) {
  const codes = { [REG]: ART.ComvexCutoffRegistry.runtime, [GATE]: ART.ComvexPriceGate.runtime, ...over.codes };
  const txs = {
    [TX1]: { input: over.input ?? ART.ComvexCutoffRegistry.creation, to: null, created: over.created ?? REG, status: over.status ?? "0x1" },
    [TX2]: { input: ART.ComvexPriceGate.creation, to: null, created: GATE, status: "0x1" },
  };
  return async (method, params) => {
    if (method === "eth_chainId") return over.chainId ?? "0x1237";
    if (method === "eth_getCode") return codes[params[0]] ?? "0x";
    if (method === "eth_call") {
      const d = params[0].data;
      if (d === "0xde54d429") return W(2);
      if (d === "0xe9eea43f") return W(over.maxCases ?? 8);
      if (d.startsWith("0xffcfa799")) {
        if (over.gateAnswers) return W(1);
        throw new Error("execution reverted");
      }
      throw new Error("unexpected call");
    }
    if (method === "eth_getTransactionByHash") return txs[params[0]] ? { input: txs[params[0]].input, to: txs[params[0]].to } : null;
    if (method === "eth_getTransactionReceipt") return txs[params[0]] ? { status: txs[params[0]].status, contractAddress: txs[params[0]].created } : null;
    throw new Error(method);
  };
}
const run = (over = {}, args = {}) => verifyDeployment({ registry: REG, registryTx: TX1, gate: GATE, gateTx: TX2, rpc: chain(over), ART, ...args });

test("a deployment of this build matches", async () => {
  const r = await run();
  assert.equal(r.ok, true, r.lines.join("\n"));
});

test("wrong chain, wrong code, wrong creation input, wrong behaviour and missing tx all fail", async () => {
  assert.equal((await run({ chainId: "0x1" })).ok, false);
  assert.equal((await run({ codes: { [REG]: ART.ComvexPriceGate.runtime } })).ok, false);
  assert.equal((await run({ input: ART.ComvexCutoffRegistry.creation + "00" })).ok, false);
  assert.equal((await run({ created: A(7) })).ok, false);
  assert.equal((await run({ status: "0x0" })).ok, false);
  assert.equal((await run({ maxCases: 9 })).ok, false);
  assert.equal((await run({ gateAnswers: true })).ok, false);
  assert.equal((await run({}, { registryTx: undefined })).ok, false);
  assert.equal((await run({}, { registry: "nope" })).ok, false);
});

test("the two contracts carry no constructor arguments and no immutables", () => {
  const all = JSON.parse(readFileSync(new URL("../src/lib/contracts/artifacts.json", import.meta.url), "utf8"));
  assert.deepEqual(all.constructorArgs, { ComvexCutoffRegistry: [], ComvexPriceGate: [] });
  for (const n of ["ComvexCutoffRegistry", "ComvexPriceGate"]) assert.ok(all.contracts[n].creation.endsWith(all.contracts[n].runtime.slice(2)));
});
