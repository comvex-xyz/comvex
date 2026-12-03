/* Shapes of /api/feeds, shared by the server reader and the browser (no server-only imports here). */
import type { FeedInfo } from "@/config/feeds";
import type { Rhythm } from "@/lib/cutoff/rhythm";

export type FeedRow = FeedInfo & {
  ok: boolean;
  roundId: string | null;
  answer: string | null;
  updatedAt: number | null;
  age: number | null;
  history: number[]; // updatedAt of earlier rounds, newest first (the latest round not included)
  rhythm: Rhythm | null;
};

/** `partial`: a batch of the read did not come back (timeout, outage), so some rows or histories are missing, not empty. */
export type FeedsSnapshot = { block: number; blockTime: number; depth: number; feeds: FeedRow[]; readAt: number; partial: boolean };

