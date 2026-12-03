"use client";

import Link from "next/link";
import { Fragment, useMemo, useState } from "react";
import { explorerAddress } from "@/config/brand";
import type { FeedInfo } from "@/config/feeds";
import { refusedShare } from "@/lib/cutoff/rhythm";
import { useJson } from "@/lib/useJson";
import type { FeedsSnapshot } from "@/lib/server/feedsTypes";
import { LiveDot, dur, useFeeds } from "@/components/site/Live";
import { ageNow, useTick } from "@/components/home/HeroWindow";
import { RhythmChart, rhythmFacts } from "@/components/kit/RhythmChart";

const AGES = [60, 300, 3600, 86400, 90000];
const KIND: Record<FeedInfo["kind"], string> = { crypto: "Crypto", stock: "Stock / ETF", rate: "Rate" };

function Detail({ address, maxAge }: { address: string; maxAge: number }) {
  const { data, error } = useJson<FeedsSnapshot>(`/api/feeds?address=${address}&depth=48`, 60_000);
  const snap = data && data.feeds[0]?.address === address ? data : null;
  const f = rhythmFacts(snap, maxAge);
  return (
    <div style={{ display: "grid", gap: 10, padding: "8px 0 18px" }} data-testid="feed-detail">
      {error && !snap ? <p className="note bad">{error}</p> : <RhythmChart snap={snap} maxAge={maxAge} testid="feed-rhythm" />}
      {f ? (
        <p className="muted mono" style={{ fontSize: 12 }}>
          {f.rounds} rounds over {dur(f.span)} · median {dur(f.median)} · longest {dur(f.longest)} · refused at {dur(maxAge)}: {f.share !== null ? `${(f.share * 100).toFixed(1)}%` : "—"} of the window ·{" "}
          <Link className="accent" href={`/policy?feed=${address}&maxAge=${maxAge}`}>
            write this policy →
          </Link>
        </p>
      ) : null}
    </div>
  );
}

/** Every feed: live age, documented heartbeat, measured rhythm of the last 8 rounds, and the share a chosen maximum age refuses. */
export function FeedsTable() {
  const { data, error } = useFeeds();
  const now = useTick(1000);
  const [maxAge, setMaxAge] = useState(60);
  const [open, setOpen] = useState<string | null>(null);
  const [kind, setKind] = useState<"all" | FeedInfo["kind"]>("all");
  const rows = useMemo(() => {
    const list = (data?.feeds ?? []).filter((f) => kind === "all" || f.kind === kind);
    return list.map((f) => ({ f, share: f.updatedAt && data ? refusedShare([f.updatedAt, ...f.history], data.blockTime, maxAge) : null }));
  }, [data, kind, maxAge]);
  if (!data) return <p className="muted" style={{ marginTop: 32 }}>{error ?? "Reading every feed from the chain…"}</p>;
  const refusingNow = data.feeds.filter((f) => f.age !== null && f.age > maxAge).length;
  return (
    <div style={{ display: "grid", gap: 16, marginTop: 32 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "space-between" }}>
        <div className="seg" role="group" aria-label="Maximum age">
          {AGES.map((a) => (
            <button key={a} type="button" aria-pressed={a === maxAge} onClick={() => setMaxAge(a)} data-testid={`feeds-age-${a}`}>
              {dur(a)}
            </button>
          ))}
        </div>
        <div className="seg" role="group" aria-label="Kind">
          {(["all", "crypto", "stock", "rate"] as const).map((k) => (
            <button key={k} type="button" aria-pressed={k === kind} onClick={() => setKind(k)}>
              {k === "all" ? "All" : KIND[k]}
            </button>
          ))}
        </div>
      </div>
      <p className="muted" style={{ fontSize: 13 }} data-testid="feeds-summary">
        Read at block {data.block.toLocaleString("en-US")}: {data.feeds.filter((f) => f.ok).length} of {data.feeds.length} feeds answered. With a {dur(maxAge)} maximum age,{" "}
        {refusingNow} of them would be refused right now.
        {data.partial ? " Part of this read did not come back in time, so some round histories are shorter than usual; the next read fills them." : null}
      </p>
      <div className="scroll-x">
        <table className="tbl" data-testid="feeds-table">
          <thead>
            <tr>
              <th>Feed</th>
              <th className="r">Age now</th>
              <th className="r">Documented</th>
              <th className="r">Median</th>
              <th className="r">Longest</th>
              <th className="r">Refused at {dur(maxAge)}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ f, share }) => {
              const a = ageNow(f.age, data.readAt, now);
              const isOpen = open === f.address;
              return (
                <Fragment key={f.address}>
                  <tr onClick={() => setOpen(isOpen ? null : f.address)} style={{ cursor: "pointer" }} aria-expanded={isOpen}>
                    <td>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                        <LiveDot off={a === null} bad={a !== null && a > maxAge} />
                        <span>
                          {f.label}
                          <span className="faint" style={{ display: "block", fontSize: 11.5 }}>
                            {KIND[f.kind]} ·{" "}
                            <a href={explorerAddress(f.address)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="mono">
                              {f.address.slice(0, 8)}…
                            </a>
                          </span>
                        </span>
                      </span>
                    </td>
                    <td className="r mono">{a !== null ? dur(a) : "not read"}</td>
                    <td className="r mono faint">
                      {dur(f.heartbeat)} / {f.deviation}%
                    </td>
                    <td className="r mono">{dur(f.rhythm?.median)}</td>
                    <td className="r mono">{dur(f.rhythm?.longest)}</td>
                    <td className="r mono">{share !== null ? `${(share * 100).toFixed(1)}%` : "—"}</td>
                  </tr>
                  {isOpen ? (
                    <tr>
                      <td colSpan={6}>
                        <Detail address={f.address} maxAge={maxAge} />
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
