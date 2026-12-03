"use client";

import Link from "next/link";
import { useState } from "react";
import { FEEDS } from "@/config/feeds";
import { useJson } from "@/lib/useJson";
import type { FeedsSnapshot } from "@/lib/server/feedsTypes";
import { RhythmChart, rhythmFacts } from "@/components/kit/RhythmChart";
import { ClockIcon, PulseIcon, ShieldIcon } from "@/components/site/Icons";
import { dur } from "@/components/site/Live";

const PICK = ["ETH / USD", "BTC / USD", "NVDA / USD", "USDC / USD"].map((l) => FEEDS.find((f) => f.label === l)!).filter(Boolean);
const AGES = [60, 3600];

/** The heartbeat a feed really keeps: 48 rounds of history for one feed, against a chosen maximum age. */
export function HomeRhythm() {
  const [feed, setFeed] = useState(PICK[0]);
  const [maxAge, setMaxAge] = useState(60);
  const { data, error } = useJson<FeedsSnapshot>(`/api/feeds?address=${feed.address}&depth=48`, 60_000);
  const snap = data && data.feeds[0]?.address === feed.address ? data : null;
  const f = rhythmFacts(snap, maxAge);
  return (
    <>
      <div className="inner" style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "space-between", paddingBottom: 18 }}>
        <div className="seg" role="group" aria-label="Feed">
          {PICK.map((p) => (
            <button key={p.address} type="button" aria-pressed={p.address === feed.address} onClick={() => setFeed(p)}>
              {p.label}
            </button>
          ))}
        </div>
        <div className="seg" role="group" aria-label="Maximum age">
          {AGES.map((a) => (
            <button key={a} type="button" aria-pressed={a === maxAge} onClick={() => setMaxAge(a)}>
              max age {dur(a)}
            </button>
          ))}
        </div>
      </div>
      <div className="inner" style={{ paddingBottom: 32 }}>
        {error && !snap ? <p className="note bad">{error}</p> : <RhythmChart snap={snap} maxAge={maxAge} testid="home-rhythm" />}
        <p className="faint mono" style={{ fontSize: 11.5, marginTop: 10 }}>
          {snap ? `${feed.label} · ${f?.rounds ?? 0} rounds read at block ${snap.block.toLocaleString("en-US")} · documented heartbeat ${dur(feed.heartbeat)}, deviation ${feed.deviation}%` : "…"}{" "}
          <Link href="/feeds" className="accent">
            all feeds →
          </Link>
        </p>
      </div>
      <div className="nums" data-testid="home-nums">
        <div>
          <ClockIcon size={16} />
          <div className="n mono">{f ? dur(f.median) : "—"}</div>
          <div className="k">median time between the last rounds</div>
        </div>
        <div>
          <PulseIcon size={16} />
          <div className="n mono">{f ? dur(f.longest) : "—"}</div>
          <div className="k">longest gap in that window</div>
        </div>
        <div>
          <ShieldIcon size={16} />
          <div className="n mono">{f && f.share !== null ? `${(f.share * 100).toFixed(1)}%` : "—"}</div>
          <div className="k">of that window a {dur(maxAge)} policy would refuse</div>
        </div>
      </div>
    </>
  );
}
