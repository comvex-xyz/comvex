import { NextResponse } from "next/server";
import { isKnownFeed } from "@/config/feeds";
import { allowPublic, readBody, tooLarge, tooMany } from "@/lib/guard";
import { getStore } from "@/lib/server/store";
import { BoundaryError, runBoundary, validateInput, type BoundaryInput } from "@/lib/cutoff/boundary";
import { serverEnv } from "@/lib/server/boundary";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/*
 * POST /api/boundary: runs the boundary cases of a cutoff policy against Robinhood Chain (eth_call with block-time and code
 * overrides at one pinned block) and returns the report, its keccak256 hash and the exact JSON-RPC requests sent, so anyone can
 * repeat them. Reads only: nothing is signed or sent. Limits: a known Robinhood Chain feed, at most 8 cases, call data up to
 * 2,048 bytes, candidate bytecode up to 24,576 bytes, 500,000 gas per call, a few runs per minute per network.
 */
const MAX_BODY = 60_000;

export async function POST(request: Request) {
  if (!(await allowPublic(getStore(), request, "boundary", 8, 200))) return tooMany();
  const body = await readBody<BoundaryInput>(request, MAX_BODY);
  if (!body.ok) return body.tooLarge ? tooLarge() : NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  const input = body.value;
  const shaped: BoundaryInput = {
    feed: input?.feed,
    maxAge: input?.maxAge,
    offsets: input?.offsets,
    target: input?.target,
  } as BoundaryInput;
  if (!shaped.target || typeof shaped.target !== "object" || !["gate", "address", "bytecode"].includes((shaped.target as { kind?: string }).kind ?? "")) {
    return NextResponse.json({ error: "Target must be the reference gate, a deployed address or candidate bytecode." }, { status: 400 });
  }
  const t = shaped.target;
  shaped.target = t.kind === "gate" ? { kind: "gate" } : t.kind === "address" ? { kind: "address", address: t.address, callData: t.callData, mode: t.mode } : { kind: "bytecode", runtime: t.runtime, callData: t.callData, mode: t.mode };
  const invalid = validateInput(shaped);
  if (invalid) return NextResponse.json({ error: invalid }, { status: 400 });
  if (!isKnownFeed(shaped.feed)) return NextResponse.json({ error: "Pick one of the Chainlink feeds on Robinhood Chain listed on /feeds." }, { status: 400 });
  try {
    const out = await runBoundary(shaped, serverEnv());
    return NextResponse.json(out, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    const msg = e instanceof BoundaryError ? e.message : "The chain could not be reached. Nothing was judged; try again in a moment.";
    return NextResponse.json({ error: msg }, { status: e instanceof BoundaryError ? 422 : 503, headers: { "cache-control": "no-store" } });
  }
}
