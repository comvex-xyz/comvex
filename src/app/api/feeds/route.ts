import { NextResponse } from "next/server";
import { FEEDS, feedByAddress } from "@/config/feeds";
import { allowPublic, tooMany } from "@/lib/guard";
import { getStore } from "@/lib/server/store";
import { readFeeds, type FeedsSnapshot } from "@/lib/server/feeds";
import { bad, fail, ok } from "@/lib/server/respond";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/*
 * GET /api/feeds: every Chainlink feed on Robinhood Chain with its live age and the rhythm of its last 8 rounds, read at one
 * block. GET /api/feeds?address=0x…&depth=48: one known feed with up to 96 earlier rounds. Snapshots are kept 20 s and
 * refreshed by one request at a time. While a refresh runs, callers get the last complete snapshot at once (it carries its own
 * block and read time, so ages stay exact); only the very first read is waited for. A refresh that comes back partial (a batch
 * timed out) never replaces a complete snapshot.
 */
let all: { at: number; value: FeedsSnapshot } | null = null;
let flying: Promise<FeedsSnapshot> | null = null;
const one = new Map<string, { at: number; value: FeedsSnapshot }>();

function refreshAll() {
  flying ??= readFeeds(FEEDS, 8)
    .then((value) => {
      if (value.feeds.some((f) => f.ok) && (!value.partial || !all || all.value.partial)) all = { at: Date.now(), value };
      else if (all) all = { ...all, at: Date.now() - 10_000 }; // keep serving it, retry sooner than a full period
      return value;
    })
    .finally(() => {
      flying = null;
    });
  return flying;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const address = url.searchParams.get("address");
  if (address) {
    if (!(await allowPublic(getStore(), request, "feed-one", 20, 400))) return tooMany();
    const f = feedByAddress(address);
    if (!f) return bad("Not one of the Robinhood Chain feeds this site reads.");
    const depth = Math.min(96, Math.max(2, Number(url.searchParams.get("depth") ?? 48) || 48));
    const key = `${f.address}:${depth}`;
    const hit = one.get(key);
    if (hit && Date.now() - hit.at < 30_000) return ok(hit.value, 20);
    try {
      const value = await readFeeds([f], depth);
      if (value.partial && hit) return ok(hit.value, 5);
      if (one.size > 200) one.clear();
      if (!value.partial) one.set(key, { at: Date.now(), value });
      return ok(value, value.partial ? 5 : 20);
    } catch (e) {
      if (hit) return ok(hit.value, 5);
      return fail(e);
    }
  }
  if (!(await allowPublic(getStore(), request, "feeds", 30, 600))) return tooMany();
  if (!all) {
    try {
      await refreshAll();
    } catch (e) {
      if (!all) return fail(e);
    }
  } else if (Date.now() - all.at > 20_000) {
    refreshAll().catch(() => {}); // the last complete snapshot answers now; the refresh lands for the next caller
  }
  if (!all) return NextResponse.json({ error: "Feed data is not available yet." }, { status: 503 });
  return ok(all.value, 20);
}
