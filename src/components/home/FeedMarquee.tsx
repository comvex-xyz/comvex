"use client";

import Link from "next/link";
import { LiveDot, Roll, dur, useFeeds } from "@/components/site/Live";
import { ageNow, useTick } from "@/components/home/HeroWindow";

/** "Feeds right now": the live age of every Robinhood Chain feed, scrolling sideways (MOTION.txt M2), paused on hover. */
export function FeedMarquee() {
  const { data, error } = useFeeds();
  const now = useTick(1000);
  const rows = (data?.feeds ?? []).filter((f) => f.ok);
  const items = rows.map((f) => {
    const a = ageNow(f.age, data?.readAt, now);
    return (
      <span key={f.address} className="marq-item">
        <LiveDot off={a === null} bad={a !== null && a > 3600} />
        <span style={{ color: "var(--ink)" }}>{f.label}</span>
        <span className="chip" style={{ minHeight: 0, padding: 0, border: 0 }}>
          <span className="val">{a !== null ? <Roll text={dur(a)} /> : "—"}</span>
        </span>
      </span>
    );
  });
  return (
    <div className="stats" data-testid="feed-marquee">
      <Link href="/feeds" className="lead" style={{ display: "grid" }}>
        <span>Feed ages right now</span>
        <span className="faint mono" style={{ fontSize: 11.5 }}>
          {data ? `${rows.length} feeds · block ${data.block.toLocaleString("en-US")}` : error ? "chain not reachable" : "reading…"}
        </span>
      </Link>
      <div className="marq">
        <div className="marq-track">
          {items}
          {/* repeated once so the loop has no seam; hidden from screen readers */}
          <span aria-hidden="true" style={{ display: "contents" }}>
            {items}
          </span>
        </div>
      </div>
    </div>
  );
}
