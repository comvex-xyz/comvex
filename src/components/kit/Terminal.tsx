"use client";

import type { BoundaryOutcome } from "@/lib/cutoff/boundary";
import { terminalLines } from "@/lib/cutoff/terminal";

/** A boundary run printed like a forge run; lines type in one after another (MOTION.txt M10). */
export function Terminal({ out, idle, runKey = 0, testid = "terminal" }: { out: BoundaryOutcome | null; idle: string[]; runKey?: number; testid?: string }) {
  const lines = out ? terminalLines(out) : idle.map((text) => ({ text, cls: "faint" as const }));
  return (
    <div className="term" data-testid={testid} key={runKey} aria-live="polite">
      {lines.map((l, i) => (
        <span key={i} className={`ln ${out ? "typed" : ""} ${l.cls ?? ""}`} style={{ ["--i" as string]: i }}>
          {l.text}
        </span>
      ))}
    </div>
  );
}
