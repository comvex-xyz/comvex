"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ETH_USD_FEED, feedByAddress } from "@/config/feeds";
import { updateRule } from "@/lib/feedrule";
import { MarkGlyph } from "@/components/site/Mark";
import { LiveDot, Roll, dur, useFeeds } from "@/components/site/Live";
import { PlayIcon, FileIcon, PulseIcon, ListIcon, BookIcon } from "@/components/site/Icons";
import { Terminal } from "@/components/kit/Terminal";
import { useBoundary } from "@/components/kit/useBoundary";

const MAX_AGE = 60;
const ETH_FEED = feedByAddress(ETH_USD_FEED);

/** A clock that ticks every `every` ms, so ages count up between feed refreshes. */
export function useTick(every = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(t);
  }, [every]);
  return now;
}

/** Age of a snapshot row now: the age at the read block plus the seconds since the snapshot was read. */
export function ageNow(age: number | null | undefined, readAt: number | undefined, now: number) {
  if (age === null || age === undefined || !readAt) return null;
  return age + Math.max(0, Math.floor((now - readAt) / 1000));
}

/*
 * The hero's app window: the live ETH / USD round, its age against a 60 s policy, the rule drawn on a ruler (an illustration of
 * the rule, labelled as one), and a button that runs the real 59/60/61 s boundary against the reference gate.
 */
export function HeroWindow() {
  const { data } = useFeeds();
  const now = useTick();
  const b = useBoundary();
  const eth = data?.feeds.find((f) => f.address === ETH_USD_FEED);
  const age = ageNow(eth?.age, data?.readAt, now);
  const fresh = age !== null && age <= MAX_AGE;
  const price = eth?.answer ? Number(BigInt(eth.answer)) / 10 ** eth.decimals : null;
  return (
    <div className="win" data-testid="hero-window">
      <div className="win-grid">
        <aside className="win-side" aria-hidden="true">
          <div className="brand">
            <MarkGlyph size={18} /> Comvex
          </div>
          <span className="it">
            <FileIcon size={14} /> Policy
          </span>
          <a className="on">
            <PlayIcon size={14} /> Boundary
          </a>
          <span className="it">
            <PulseIcon size={14} /> Feeds
          </span>
          <span className="it">
            <ListIcon size={14} /> Reports
          </span>
          <span className="it">
            <BookIcon size={14} /> Docs
          </span>
          <div className="label" style={{ margin: "18px 8px 6px", fontSize: 10.5 }}>
            Policy
          </div>
          <span className="it mono" style={{ fontSize: 12 }}>
            ETH / USD · {MAX_AGE} s
          </span>
        </aside>
        <div className="win-main">
          <div className="win-tabs" aria-hidden="true">
            <span className="on">Boundary</span>
            <span>Guard.sol</span>
            <span>Cutoff.t.sol</span>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "grid", gap: 2 }}>
              <span className="label">ETH / USD on Robinhood Chain</span>
              <span className="mono" style={{ fontSize: 22 }} data-testid="hero-price">
                {price !== null ? `$${price.toLocaleString("en-US", { maximumFractionDigits: 2, minimumFractionDigits: 2 })}` : "reading…"}
              </span>
            </div>
            <div style={{ display: "grid", gap: 4, justifyItems: "end" }}>
              <span className="label">Round age now</span>
              <span className="mono" style={{ display: "inline-flex", gap: 8, alignItems: "center", fontSize: 15 }} data-testid="hero-age">
                <LiveDot off={age === null} bad={age !== null && !fresh} />
                {age !== null ? <Roll text={`${age.toLocaleString("en-US")} s`} /> : "…"}
                {age !== null ? (
                  <span className={`tag ${fresh ? "ok" : "no"}`}>
                    {fresh ? "accept" : "refuse"} at {MAX_AGE} s
                  </span>
                ) : null}
              </span>
            </div>
          </div>
          <div className="ruler" style={{ ["--cut" as string]: `${(MAX_AGE / 90) * 100}%` }} aria-hidden="true">
            <span className="track" />
            <span className="cut" />
            <span className="head" />
            {[0, 30, 60, 90].map((t) => (
              <span key={t} className="tick" style={{ left: `${(t / 90) * 100}%` }}>
                {t}s
              </span>
            ))}
          </div>
          <p className="faint" style={{ fontSize: 11.5, marginTop: 8 }}>
            The rule, drawn: accept up to {MAX_AGE} s after the round, refuse from {MAX_AGE + 1} s. The run below asks the chain.
          </p>
          {ETH_FEED ? (
            <p className="faint" style={{ fontSize: 11.5, marginTop: 4 }} data-testid="hero-update-rule">
              ETH/USD updates on {updateRule(ETH_FEED.deviation, ETH_FEED.heartbeat)} (Chainlink feed directory).
            </p>
          ) : null}
          <div className="code" style={{ marginTop: 14 }}>
            <div className="code-head">
              <span className="mono">eth_call · block-time overrides</span>
              <button type="button" className="btn green sm" onClick={() => b.run({ feed: ETH_USD_FEED, maxAge: MAX_AGE, target: { kind: "gate" } })} disabled={b.busy} data-testid="hero-run">
                <PlayIcon size={12} /> {b.busy ? "Running…" : "Run 59 / 60 / 61 s"}
              </button>
            </div>
            <Terminal
              out={b.out}
              runKey={b.runs}
              testid="hero-terminal"
              idle={[
                '$ comvex boundary --feed "ETH / USD" --max-age 60 --target reference gate',
                "Press Run: three eth_calls at the head block with the clock moved to the round time + 59, 60 and 61 s, plus the live case.",
                age !== null ? `The live case will see an age of about ${dur(age)}.` : "",
              ].filter(Boolean)}
            />
            {b.error ? (
              <p className="note bad" style={{ margin: 10 }}>
                {b.error}
              </p>
            ) : null}
          </div>
          {b.out ? (
            <p style={{ fontSize: 12.5, marginTop: 10 }}>
              <Link className="accent" href="/boundary">
                Open the boundary page for the requests and the record step →
              </Link>
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
