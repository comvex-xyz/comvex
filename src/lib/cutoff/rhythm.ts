/*
 * The update rhythm a feed actually kept, from its round times (newest first, the latest round first). Pure, so the feeds
 * page, the API and the tests agree.
 */
export type Rhythm = {
  rounds: number; // rounds read, latest included
  intervals: number[]; // seconds between consecutive rounds, newest first
  longest: number | null;
  median: number | null;
  /** The current wait since the latest round, which can already be longer than any finished interval. */
  openWait: number;
  /** Longest of the finished intervals and the open wait: the worst age a reader saw in this window. */
  worstAge: number;
  spanSeconds: number; // from the oldest round read to the head block
};

export function rhythm(times: number[], headTime: number): Rhythm {
  const t = times.filter((x) => Number.isFinite(x) && x > 0);
  const intervals: number[] = [];
  for (let i = 0; i + 1 < t.length; i++) intervals.push(Math.max(0, t[i] - t[i + 1]));
  const sorted = [...intervals].sort((a, b) => a - b);
  const median = sorted.length ? (sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : Math.round((sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2)) : null;
  const longest = sorted.length ? sorted[sorted.length - 1] : null;
  const openWait = t.length ? Math.max(0, headTime - t[0]) : 0;
  return {
    rounds: t.length,
    intervals,
    longest,
    median,
    openWait,
    worstAge: Math.max(openWait, longest ?? 0),
    spanSeconds: t.length ? Math.max(0, headTime - t[t.length - 1]) : 0,
  };
}

/** Share of the window in which a reader with this maximum age would have been refused (closed intervals + the open wait). */
export function refusedShare(times: number[], headTime: number, maxAge: number): number | null {
  const t = times.filter((x) => x > 0);
  if (t.length < 2) return null;
  const span = headTime - t[t.length - 1];
  if (span <= 0) return null;
  let refused = Math.max(0, headTime - t[0] - maxAge);
  for (let i = 0; i + 1 < t.length; i++) refused += Math.max(0, t[i] - t[i + 1] - maxAge);
  return refused / span;
}
