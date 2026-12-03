"use client";

import { useState } from "react";
import type { BoundaryInput, BoundaryOutcome } from "@/lib/cutoff/boundary";

/** POSTs one boundary run to /api/boundary. Nothing is signed or sent to the chain; the server only reads. */
export function useBoundary() {
  const [out, setOut] = useState<BoundaryOutcome | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [runs, setRuns] = useState(0);
  async function run(input: BoundaryInput) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/boundary", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) });
      const body = (await res.json().catch(() => null)) as (BoundaryOutcome & { error?: string }) | null;
      if (!res.ok || !body || body.error) {
        setError(body?.error ?? `The run failed (${res.status}).`);
        return null;
      }
      setOut(body);
      setRuns((n) => n + 1);
      return body;
    } catch {
      setError("Network error. Nothing was judged.");
      return null;
    } finally {
      setBusy(false);
    }
  }
  return { out, error, busy, run, runs, setOut };
}
