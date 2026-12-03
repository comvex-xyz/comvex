import { decodeErrorResult, decodeFunctionResult, encodeFunctionData, keccak256, toHex, type Abi, type Hex } from "viem";

/*
 * The boundary run. Everything here is real: each case is an eth_call of the builder's code against Robinhood Chain's live
 * state at one pinned block, with only the block time moved (eth_call block overrides) to updatedAt + offset of the feed's
 * latest round. A clock probe in the same batch proves the node applied the override. Code that is not deployed (the
 * reference gate before deployment, or a builder's candidate bytecode) is placed with a state override for that call only.
 * The module is pure (the caller passes the JSON-RPC batch function), so the server route, the tests and a script share it.
 */

export const DEFAULT_GAS = 500_000;
/** Runtime code that returns block.timestamp: TIMESTAMP PUSH1 0 MSTORE PUSH1 32 PUSH1 0 RETURN. */
export const CLOCK_CODE = "0x4260005260206000f3";
export const CLOCK_ADDRESS = "0x000000000000000000000000000000000000c10c";

export type Mode = 0 | 1;
export type TargetSpec =
  | { kind: "gate" }
  | { kind: "address"; address: Hex; callData: Hex; mode: Mode }
  | { kind: "bytecode"; runtime: Hex; callData: Hex; mode: Mode };

export type BoundaryInput = { feed: Hex; maxAge: number; offsets?: number[]; target: TargetSpec };

export type Env = {
  chainId: number;
  /** Reference gate: deployed address (null before deployment) and this build's runtime code. */
  gateAddress: Hex | null;
  gateRuntime: Hex;
  gateOverrideAddress: Hex;
  candidateOverrideAddress: Hex;
  gateAbi: Abi;
  batch: (calls: { method: string; params: unknown[] }[]) => Promise<{ result?: unknown; error?: { message?: string; code?: number; data?: unknown } }[]>;
  now?: () => Date;
};

export type Revert = { selector: string; name: string | null; args: string[] } | null;

export type CaseResult = {
  name: string;
  offset: number | null; // null = live case (no override)
  blockTime: number;
  /** Block time the EVM saw, read by the clock probe in the same batch. */
  evmTime: number | null;
  age: number;
  expected: boolean;
  accepted: boolean;
  pass: boolean;
  outcome: "returned" | "reverted";
  revert: Revert;
  returnData: string | null;
};

export type BoundaryReport = {
  kind: "comvex-boundary-report";
  version: 1;
  chainId: number;
  block: number;
  blockTime: number;
  ranAt: string;
  policy: { feed: string; maxAge: number; rule: string };
  round: { roundId: string; answer: string; updatedAt: number };
  target: { kind: TargetSpec["kind"]; address: string | null; placedWithOverride: boolean; codeHash: string; callData: string; mode: Mode; modeText: string };
  cases: CaseResult[];
  live: CaseResult;
  acceptedBits: number;
  expectedBits: number;
  passed: boolean;
};

export type BoundaryOutcome = { report: BoundaryReport; reportHash: Hex; canonical: string; requests: unknown[] };

const ROUND_ABI = [
  {
    type: "function",
    name: "latestRoundData",
    stateMutability: "view",
    inputs: [],
    outputs: [
      { name: "roundId", type: "uint80" },
      { name: "answer", type: "int256" },
      { name: "startedAt", type: "uint256" },
      { name: "updatedAt", type: "uint256" },
      { name: "answeredInRound", type: "uint80" },
    ],
  },
] as const;

const ERROR_ABI = [
  { type: "error", name: "Error", inputs: [{ type: "string", name: "message" }] },
  { type: "error", name: "Panic", inputs: [{ type: "uint256", name: "code" }] },
] as const;

const hexN = (n: number | bigint) => `0x${BigInt(n).toString(16)}`;
const isHex = (v: unknown): v is Hex => typeof v === "string" && /^0x[0-9a-fA-F]*$/.test(v);

export class BoundaryError extends Error {}

/** The offsets of the standard boundary: one second before the cutoff, the cutoff, one second after. */
export function standardOffsets(maxAge: number) {
  return [maxAge - 1, maxAge, maxAge + 1];
}

export const ruleText = (maxAge: number) => `accept while age <= ${maxAge} s; refuse when age > ${maxAge} s`;
export const modeText = (m: Mode) => (m === 0 ? "accepted = the call returns; refused = it reverts" : "accepted = the call returns true (first word non-zero); refused = it returns false or reverts");

/** Call data of the reference gate's readFresh(feed, maxAge). */
export function gateCallData(gateAbi: Abi, feed: Hex, maxAge: number): Hex {
  return encodeFunctionData({ abi: gateAbi, functionName: "readFresh", args: [feed, BigInt(maxAge)] });
}

/** Decodes a revert from the gate/generated guard errors, Error(string) or Panic(uint256). */
export function decodeRevert(gateAbi: Abi, data: unknown): Revert {
  if (!isHex(data) || data.length < 10) return null;
  const selector = data.slice(0, 10);
  for (const abi of [gateAbi, ERROR_ABI as unknown as Abi]) {
    try {
      const d = decodeErrorResult({ abi, data });
      return { selector, name: d.errorName, args: (d.args ?? []).map((a) => String(a)) };
    } catch {
      // try the next
    }
  }
  return { selector, name: null, args: [] };
}

/** Stable JSON: keys sorted at every level, so the same report always hashes the same. */
export function canonicalJson(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(",")}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o)
    .filter((k) => o[k] !== undefined)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`)
    .join(",")}}`;
}

export const hashReport = (canonical: string) => keccak256(toHex(canonical));

export function validateInput(input: BoundaryInput, opts: { maxCases?: number } = {}): string | null {
  const maxCases = opts.maxCases ?? 8;
  if (!isHex(input.feed) || input.feed.length !== 42) return "Feed must be a 0x address.";
  if (!Number.isInteger(input.maxAge) || input.maxAge < 1 || input.maxAge > 604_800) return "Maximum age must be a whole number of seconds from 1 to 604800.";
  const offsets = input.offsets ?? standardOffsets(input.maxAge);
  if (offsets.length < 1 || offsets.length > maxCases) return `Between 1 and ${maxCases} cases.`;
  if (offsets.some((o) => !Number.isInteger(o) || o < 0 || o > 2_592_000)) return "Each case is 0 to 2,592,000 seconds (30 days) after the round.";
  const t = input.target;
  if (t.kind === "address" || t.kind === "bytecode") {
    if (!isHex(t.callData) || t.callData.length < 10 || (t.callData.length - 2) % 2 !== 0 || t.callData.length > 2 + 4096) return "Call data must be 4 to 2,048 bytes of hex.";
    if (t.mode !== 0 && t.mode !== 1) return "Mode must be 0 (revert means refused) or 1 (returns bool).";
  }
  if (t.kind === "address" && !(isHex(t.address) && t.address.length === 42)) return "Target must be a 0x address.";
  if (t.kind === "bytecode" && !(isHex(t.runtime) && t.runtime.length >= 4 && t.runtime.length <= 2 + 49_152 && (t.runtime.length - 2) % 2 === 0)) return "Runtime bytecode must be hex, at most 24,576 bytes.";
  return null;
}

/** Runs the boundary. Throws BoundaryError with a plain sentence when the chain cannot answer. */
export async function runBoundary(input: BoundaryInput, env: Env): Promise<BoundaryOutcome> {
  const bad = validateInput(input);
  if (bad) throw new BoundaryError(bad);
  const offsets = input.offsets ?? standardOffsets(input.maxAge);
  const requests: unknown[] = [];
  const send = async (calls: { method: string; params: unknown[] }[]) => {
    requests.push(...calls.map((c, id) => ({ jsonrpc: "2.0", id: requests.length + id, ...c })));
    return env.batch(calls);
  };

  // 1. Pin one block and read the feed's latest round at it.
  const [head] = await send([{ method: "eth_getBlockByNumber", params: ["latest", false] }]);
  const b = head?.result as { number?: string; timestamp?: string } | null;
  if (!b?.number || !b.timestamp) throw new BoundaryError("The chain did not return its latest block.");
  const block = Number(BigInt(b.number));
  const blockTime = Number(BigInt(b.timestamp));
  const tag = hexN(block);

  // 2. Where the code lives for these calls.
  const t = input.target;
  let to: Hex;
  let callData: Hex;
  let mode: Mode;
  let code: Hex | null = null; // set when placed with a state override
  if (t.kind === "gate") {
    callData = gateCallData(env.gateAbi, input.feed, input.maxAge);
    mode = 0;
    if (env.gateAddress) to = env.gateAddress;
    else {
      to = env.gateOverrideAddress;
      code = env.gateRuntime;
    }
  } else if (t.kind === "address") {
    to = t.address;
    callData = t.callData;
    mode = t.mode;
  } else {
    to = env.candidateOverrideAddress;
    code = t.runtime;
    callData = t.callData;
    mode = t.mode;
  }

  const roundData = encodeFunctionData({ abi: ROUND_ABI, functionName: "latestRoundData" });
  const [roundAns, codeAns] = await send([
    { method: "eth_call", params: [{ to: input.feed, data: roundData }, tag] },
    { method: "eth_getCode", params: [to, tag] },
  ]);
  if (!isHex(roundAns?.result) || roundAns.result.length < 2 + 64 * 5) throw new BoundaryError("The feed did not answer latestRoundData() at this block.");
  const [roundId, answer, , updatedAtBig] = decodeFunctionResult({ abi: ROUND_ABI, functionName: "latestRoundData", data: roundAns.result }) as readonly [bigint, bigint, bigint, bigint, bigint];
  const updatedAt = Number(updatedAtBig);
  if (!updatedAt) throw new BoundaryError("The feed's latest round is empty.");
  let codeHash: Hex;
  if (code) codeHash = keccak256(code);
  else {
    const onChain = codeAns?.result;
    if (!isHex(onChain) || onChain.length <= 2) throw new BoundaryError("There is no contract at the target address on Robinhood Chain. Paste its runtime bytecode to run it before deployment.");
    codeHash = keccak256(onChain);
  }

  // 3. All cases (+ a clock probe each) and the live case, in one batch at the pinned block.
  const state = (extra: Record<string, unknown> = {}) => ({ [CLOCK_ADDRESS]: { code: CLOCK_CODE }, ...(code ? { [to]: { code } } : {}), ...extra });
  const call = { to, data: callData, gas: hexN(DEFAULT_GAS) };
  const calls: { method: string; params: unknown[] }[] = [];
  for (const o of offsets) {
    const time = hexN(updatedAt + o);
    calls.push({ method: "eth_call", params: [call, tag, state(), { time }] });
    calls.push({ method: "eth_call", params: [{ to: CLOCK_ADDRESS, data: "0x" }, tag, state(), { time }] });
  }
  calls.push({ method: "eth_call", params: [call, tag, state()] });
  calls.push({ method: "eth_call", params: [{ to: CLOCK_ADDRESS, data: "0x" }, tag, state()] });
  const answers = await send(calls);

  const judge = (k: number, name: string, offset: number | null): CaseResult => {
    const a = answers[2 * k];
    const clock = answers[2 * k + 1];
    const evmTime = isHex(clock?.result) && clock.result.length >= 66 ? Number(BigInt(clock.result)) : null;
    const time = offset === null ? blockTime : updatedAt + offset;
    const age = Math.max(0, time - updatedAt);
    const expected = time >= updatedAt && age <= input.maxAge;
    let accepted = false;
    let outcome: CaseResult["outcome"] = "reverted";
    let revert: Revert = null;
    let returnData: string | null = null;
    if (a && a.error) {
      const msg = a.error.message ?? "";
      const revertish = /revert/i.test(msg) || a.error.code === 3 || isHex(a.error.data);
      if (!revertish) throw new BoundaryError(`The node refused the call (${msg.slice(0, 120) || "no message"}). Nothing was judged.`);
      revert = decodeRevert(env.gateAbi, a.error.data);
    } else if (isHex(a?.result)) {
      outcome = "returned";
      returnData = a.result.length > 2 + 64 * 4 ? `${a.result.slice(0, 2 + 64 * 4)}…` : a.result;
      accepted = mode === 0 ? true : a.result.length >= 66 && BigInt(a.result.slice(0, 66)) !== 0n;
    } else throw new BoundaryError("The node returned no answer for a case. Nothing was judged.");
    return { name, offset, blockTime: time, evmTime, age, expected, accepted, pass: accepted === expected, outcome, revert, returnData };
  };

  const cases = offsets.map((o, k) => judge(k, o === input.maxAge ? "at the cutoff" : o < input.maxAge ? `${input.maxAge - o} s before the cutoff` : `${o - input.maxAge} s after the cutoff`, o));
  for (const c of cases) {
    if (c.evmTime !== null && c.evmTime !== c.blockTime) throw new BoundaryError("This node ignored the block-time override, so the cases cannot be judged.");
  }
  const live = judge(offsets.length, "live (current block time)", null);
  const acceptedBits = cases.reduce((m, c, i) => m | (c.accepted ? 1 << i : 0), 0);
  const expectedBits = cases.reduce((m, c, i) => m | (c.expected ? 1 << i : 0), 0);

  const report: BoundaryReport = {
    kind: "comvex-boundary-report",
    version: 1,
    chainId: env.chainId,
    block,
    blockTime,
    ranAt: (env.now?.() ?? new Date()).toISOString(),
    policy: { feed: input.feed, maxAge: input.maxAge, rule: ruleText(input.maxAge) },
    round: { roundId: roundId.toString(), answer: answer.toString(), updatedAt },
    target: { kind: t.kind, address: code ? null : to, placedWithOverride: Boolean(code), codeHash, callData, mode, modeText: modeText(mode) },
    cases,
    live,
    acceptedBits,
    expectedBits,
    passed: acceptedBits === expectedBits && live.pass,
  };
  const canonical = canonicalJson(report);
  return { report, reportHash: hashReport(canonical), canonical, requests };
}
