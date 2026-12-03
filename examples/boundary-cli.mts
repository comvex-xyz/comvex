/*
 * Run a Comvex boundary from a terminal or a CI job, with no browser and no token.
 *
 * It uses the same module as the site (src/lib/cutoff/boundary.ts): one block is pinned, the feed's latest round is read at it,
 * and the target is called with eth_call at round time + (maxAge - 1), maxAge and (maxAge + 1) seconds (block-time override, the
 * fourth eth_call parameter), plus once at the real block time. A clock probe in the same batch proves the node applied the
 * override; if it did not, nothing is judged.
 *
 *   npx tsx examples/boundary-cli.mts --feed 0x78F3556b67E17Df817D51Ef5a990cDaF09E8d3A9 --max-age 60
 *   npx tsx examples/boundary-cli.mts --feed <feed> --max-age 60 --target <address> --call 0x… [--mode 0|1]
 *   npx tsx examples/boundary-cli.mts --feed <feed> --max-age 60 --runtime-file out.hex --call 0x… [--mode 0|1]
 *   add --json report.json to write the report (its keccak256 is the report hash the registry stores)
 *
 * Without --target or --runtime-file it runs the reference gate (ComvexPriceGate) placed by a state override at a fixed
 * address, so it works before any deployment. RPC: --rpc or BOUNDARY_RPC_URL, default the official Robinhood Chain endpoint
 * (it supports block and state overrides). Exit code 0 when every case matches the rule, 1 when one differs, 2 on bad input or
 * an RPC failure: a CI step can fail on it.
 */
import fs from "node:fs";
import type { Abi, Hex } from "viem";
import artifacts from "../src/lib/contracts/artifacts.json" with { type: "json" };
import { BoundaryError, runBoundary, type BoundaryInput, type Mode } from "../src/lib/cutoff/boundary";

const DEFAULT_RPC = "https://rpc.mainnet.chain.robinhood.com";
const GATE_OVERRIDE_ADDRESS = "0x000000000000000000000000000000000000c0de";
const CANDIDATE_OVERRIDE_ADDRESS = "0x000000000000000000000000000000000000ca4d";

function args(argv: string[]) {
  const out: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (!k.startsWith("--")) continue;
    out[k.slice(2)] = argv[i + 1] ?? "";
    i++;
  }
  return out;
}

const a = args(process.argv.slice(2));
const rpc = a.rpc || process.env.BOUNDARY_RPC_URL || DEFAULT_RPC;
const hex = (v: string | undefined) => (v && /^0x[0-9a-fA-F]*$/.test(v) ? (v as Hex) : null);

function fail(msg: string): never {
  console.error(msg);
  process.exit(2);
}

const feed = hex(a.feed);
const maxAge = Number(a["max-age"] ?? 60);
if (!feed) fail("--feed must be a 0x address (a Chainlink proxy on Robinhood Chain).");
const mode = Number(a.mode ?? 0) as Mode;
let target: BoundaryInput["target"] = { kind: "gate" };
if (a.target) {
  const address = hex(a.target);
  const callData = hex(a.call);
  if (!address || !callData) fail("--target needs a 0x address and --call the call data (0x…).");
  target = { kind: "address", address, callData, mode };
} else if (a["runtime-file"]) {
  const runtime = hex(fs.readFileSync(a["runtime-file"], "utf8").trim());
  const callData = hex(a.call);
  if (!runtime || !callData) fail("--runtime-file must hold 0x runtime bytecode and --call the call data (0x…).");
  target = { kind: "bytecode", runtime, callData, mode };
}

const gate = artifacts.contracts.ComvexPriceGate;
let id = 0;
async function batch(calls: { method: string; params: unknown[] }[]) {
  const body = calls.map((c) => ({ jsonrpc: "2.0", id: ++id, ...c }));
  const res = await fetch(rpc, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) throw new BoundaryError(`RPC answered HTTP ${res.status}.`);
  const answers = (await res.json()) as { id: number; result?: unknown; error?: { message?: string; code?: number; data?: unknown } }[];
  if (!Array.isArray(answers)) throw new BoundaryError("RPC did not answer the batch.");
  const byId = new Map(answers.map((x) => [x.id, x]));
  return body.map((b) => byId.get(b.id) ?? { error: { message: "missing answer" } });
}

try {
  const out = await runBoundary(
    { feed, maxAge, target },
    {
      chainId: 4663,
      gateAddress: null,
      gateRuntime: gate.runtime as Hex,
      gateOverrideAddress: GATE_OVERRIDE_ADDRESS,
      candidateOverrideAddress: CANDIDATE_OVERRIDE_ADDRESS,
      gateAbi: gate.abi as Abi,
      batch,
    },
  );
  const r = out.report;
  console.log(`block ${r.block} · round ${r.round.roundId} updated ${new Date(r.round.updatedAt * 1000).toISOString()}`);
  console.log(`rule: ${r.policy.rule}`);
  for (const c of [...r.cases, r.live]) {
    const tag = c.offset === null ? "live" : `+${c.offset}`;
    const why = c.revert?.name ? ` ${c.revert.name}` : "";
    console.log(`[${c.pass ? "PASS" : "FAIL"}] ${tag.padEnd(5)} age ${c.age} s  expected ${c.expected ? "accept" : "refuse"}  got ${c.accepted ? "accept" : "refuse"}${why}`);
  }
  console.log(`code hash ${r.target.codeHash}`);
  console.log(`report hash ${out.reportHash}`);
  if (a.json) fs.writeFileSync(a.json, out.canonical);
  process.exit(r.passed ? 0 : 1);
} catch (e) {
  fail(e instanceof Error ? e.message : String(e));
}
