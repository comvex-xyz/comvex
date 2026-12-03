"use client";

import { useChain } from "@/components/site/useChain";
import { CHAIN } from "@/config/brand";
import { useJson } from "@/lib/useJson";
import type { FeedsSnapshot } from "@/lib/server/feedsTypes";

/** A number whose characters roll in from below when they change (MOTION.txt M1). The key forces a fresh animation per change. */
export function Roll({ text, className = "" }: { text: string; className?: string }) {
  return (
    <span className={`roll tnum ${className}`} aria-label={text}>
      {[...text].map((ch, i) => (
        <span key={`${i}-${ch}`} className={/\d/.test(ch) ? "d" : ""} aria-hidden="true">
          {ch === " " ? "\u00a0" : ch}
        </span>
      ))}
    </span>
  );
}

export function LiveDot({ off = false, bad = false }: { off?: boolean; bad?: boolean }) {
  return <span className={`live ${off ? "off" : ""} ${bad ? "bad" : ""}`} aria-hidden="true" />;
}

/** Live head block of Robinhood Chain (from /api/chain). */
export function BlockChip() {
  const { data, error } = useChain();
  return (
    <a className="bl-chip" href={data?.block ? `${CHAIN.explorer}/block/${data.block}` : CHAIN.explorer} target="_blank" rel="noreferrer" data-testid="block-chip">
      <LiveDot off={!data?.block} bad={Boolean(error) && !data} />
      {data?.block ? (
        <>
          block <Roll text={data.block.toLocaleString("en-US")} />
        </>
      ) : error ? (
        "chain not reachable"
      ) : (
        "reading the chain…"
      )}
    </a>
  );
}

/** Every Robinhood Chain feed with live age and measured rhythm (/api/feeds, refreshed every 20 s). */
export function useFeeds() {
  return useJson<FeedsSnapshot>("/api/feeds", 20_000);
}

/** Seconds as "59 s", "17 min 3 s", "4 h 2 min", "1 d 3 h". */
export function dur(sec: number | null | undefined): string {
  if (sec === null || sec === undefined || !Number.isFinite(sec)) return "—";
  const s = Math.max(0, Math.round(sec));
  if (s < 120) return `${s} s`;
  if (s < 3600) return `${Math.floor(s / 60)} min ${s % 60} s`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`;
  return `${Math.floor(s / 86400)} d ${Math.floor((s % 86400) / 3600)} h`;
}
