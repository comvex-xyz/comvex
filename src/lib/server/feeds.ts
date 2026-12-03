import "server-only";
import { decodeFunctionResult, encodeFunctionData } from "viem";
import { FEEDS, FEED_ABI, type FeedInfo } from "@/config/feeds";
import { multicall } from "@/lib/server/chainread";
import { rpc } from "@/lib/feeds/rpc";
import { rhythm } from "@/lib/cutoff/rhythm";
import { allowedFeeds } from "@/lib/cutoff/feedGuard";

/*
 * Live age and measured update rhythm of every Chainlink feed on Robinhood Chain. One block is read for the head time, then
 * Multicall3 reads latestRoundData() of all feeds and getRoundData() of the rounds before it, so every number comes from the
 * chain in a handful of requests. Nothing is filled in when a read fails: that feed says "not read".
 */

export type { FeedRow, FeedsSnapshot } from "@/lib/server/feedsTypes";
import type { FeedRow, FeedsSnapshot } from "@/lib/server/feedsTypes";

const enc = (fn: "latestRoundData" | "getRoundData", args: readonly unknown[] = []) => encodeFunctionData({ abi: FEED_ABI, functionName: fn, args } as never);
const decRound = (fn: "latestRoundData" | "getRoundData", raw: string | null) => {
  if (!raw) return null;
  try {
    return decodeFunctionResult({ abi: FEED_ABI, functionName: fn, data: raw as `0x${string}` }) as readonly [bigint, bigint, bigint, bigint, bigint];
  } catch {
    return null;
  }
};

/** Reads `list` at the head block with `depth` earlier rounds each. */
export async function readFeeds(requested: readonly FeedInfo[] = FEEDS, depth = 8): Promise<FeedsSnapshot> {
  // Only allowlisted Chainlink proxies, at most 64, with the allowlist's own labels (lib/cutoff/feedGuard.ts).
  const list = allowedFeeds(requested);
  depth = Math.min(96, Math.max(1, Math.floor(depth)));
  const head = await rpc<{ number: string; timestamp: string }>("eth_getBlockByNumber", ["latest", false]);
  const block = Number(BigInt(head.number));
  const blockTime = Number(BigInt(head.timestamp));
  const stats = { failedChunks: 0 };
  const latest = await multicall(list.map((f) => ({ to: f.address, data: enc("latestRoundData") })), 60, stats);
  const rounds = latest.map((raw) => decRound("latestRoundData", raw));
  const histCalls: { to: string; data: string; feed: number }[] = [];
  rounds.forEach((r, i) => {
    if (!r) return;
    const id = r[0];
    const agg = id & ((1n << 64n) - 1n); // round number inside the current phase
    for (let k = 1n; k <= BigInt(depth) && k < agg; k++) histCalls.push({ to: list[i].address, data: enc("getRoundData", [id - k]), feed: i });
  });
  const hist = await multicall(histCalls, 100, stats);
  const history: number[][] = list.map(() => []);
  hist.forEach((raw, j) => {
    const r = decRound("getRoundData", raw);
    if (r && r[3] > 0n) history[histCalls[j].feed].push(Number(r[3]));
  });
  const feeds: FeedRow[] = list.map((f, i) => {
    const r = rounds[i];
    const updatedAt = r && r[3] > 0n ? Number(r[3]) : null;
    return {
      ...f,
      ok: updatedAt !== null,
      roundId: r ? r[0].toString() : null,
      answer: r ? r[1].toString() : null,
      updatedAt,
      age: updatedAt !== null ? Math.max(0, blockTime - updatedAt) : null,
      history: history[i],
      rhythm: updatedAt !== null ? rhythm([updatedAt, ...history[i]], blockTime) : null,
    };
  });
  return { block, blockTime, depth, feeds, readAt: Date.now(), partial: stats.failedChunks > 0 };
}
