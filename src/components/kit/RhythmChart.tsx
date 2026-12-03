"use client";

import { useMemo } from "react";
import type { FeedsSnapshot } from "@/lib/server/feedsTypes";
import { refusedShare } from "@/lib/cutoff/rhythm";
import { dur } from "@/components/site/Live";

/*
 * The intervals between a feed's recent rounds as bars (oldest left), the open wait since the latest round as the last bar,
 * and the policy's maximum age as a line across. Every bar is a measured interval from getRoundData(); nothing is smoothed.
 */
export function RhythmChart({ snap, maxAge, testid = "rhythm-chart" }: { snap: FeedsSnapshot | null; maxAge: number; testid?: string }) {
  const row = snap?.feeds[0];
  const model = useMemo(() => {
    if (!row?.ok || !row.updatedAt || !snap) return null;
    const times = [row.updatedAt, ...row.history];
    const closed = [...(row.rhythm?.intervals ?? [])].reverse();
    const open = Math.max(0, snap.blockTime - row.updatedAt);
    const bars = [...closed.map((v) => ({ v, open: false })), { v: open, open: true }];
    const top = Math.max(maxAge * 1.2, ...bars.map((b) => b.v), 1);
    return { bars, top, share: refusedShare(times, snap.blockTime, maxAge), times };
  }, [row, snap, maxAge]);

  if (!model) return <div className="box muted" data-testid={testid}>{snap ? "This feed could not be read right now." : "Reading round history from the chain…"}</div>;
  const W = 720;
  const H = 240;
  const pad = { l: 8, r: 8, t: 12, b: 22 };
  const n = model.bars.length;
  const bw = (W - pad.l - pad.r) / n;
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / model.top);
  const cutY = y(maxAge);
  return (
    <div className="chart" data-testid={testid} key={`${row?.address}-${maxAge}`}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Intervals between the last ${n - 1} rounds and the current wait, against a ${maxAge} s maximum age`}>
        {[0.25, 0.5, 0.75, 1].map((k) => (
          <line key={k} x1={pad.l} x2={W - pad.r} y1={y(model.top * k)} y2={y(model.top * k)} stroke="rgba(255,255,255,.06)" />
        ))}
        {model.bars.map((b, i) => {
          const over = b.v > maxAge;
          const x = pad.l + i * bw + bw * 0.18;
          return (
            <g key={i}>
              <rect className="grow" style={{ ["--i" as string]: i }} x={x} y={y(b.v)} width={bw * 0.64} height={Math.max(1, H - pad.b - y(b.v))} rx="2" fill={over ? "rgba(255,138,122,.55)" : "rgba(204,255,0,.8)"} stroke={b.open ? "#fff" : "none"} strokeDasharray={b.open ? "3 3" : undefined}>
                <title>{`${b.open ? "Open wait" : "Interval"}: ${dur(b.v)}`}</title>
              </rect>
            </g>
          );
        })}
        <g className="draw">
          <line x1={pad.l} x2={W - pad.r} y1={cutY} y2={cutY} stroke="#fff" strokeWidth="1.5" strokeDasharray="5 4" />
        </g>
        <text x={W - pad.r} y={cutY - 6} textAnchor="end" fill="#fff" fontSize="11" fontFamily="var(--font-mono)">
          max age {maxAge} s
        </text>
        <text x={pad.l} y={H - 6} fill="#66706a" fontSize="11" fontFamily="var(--font-mono)">
          older rounds
        </text>
        <text x={W - pad.r} y={H - 6} textAnchor="end" fill="#66706a" fontSize="11" fontFamily="var(--font-mono)">
          now (dashed: open wait)
        </text>
      </svg>
    </div>
  );
}

export function rhythmFacts(snap: FeedsSnapshot | null, maxAge: number) {
  const row = snap?.feeds[0];
  if (!row?.ok || !row.updatedAt || !snap) return null;
  const share = refusedShare([row.updatedAt, ...row.history], snap.blockTime, maxAge);
  return { row, share, median: row.rhythm?.median ?? null, longest: row.rhythm?.longest ?? null, rounds: row.rhythm?.rounds ?? 0, span: row.rhythm?.spanSeconds ?? 0 };
}
