"use client";

import Link from "next/link";
import { useJson } from "@/lib/useJson";
import type { RegistryView } from "@/lib/server/registryTypesView";
import { ReportCard } from "@/components/kit/ReportCard";
import { REGISTRY_NAME } from "@/config/contracts";

/** The newest reports recorded on ComvexCutoffRegistry (M7: cards dim at the scroller's edges). Empty states say why. */
export function ReportsStrip() {
  const { data, error } = useJson<RegistryView>("/api/registry", 30_000);
  if (!data) return <p className="inner muted" style={{ paddingBottom: 48 }}>{error ? error : "Reading the registry…"}</p>;
  if (!data.deployed)
    return (
      <div className="inner" style={{ paddingBottom: 48 }}>
        <div className="note" data-testid="registry-not-deployed">
          {REGISTRY_NAME} is not deployed on Robinhood Chain yet, so there are no reports to show. Boundary runs work now; recording them starts once the
          registry has an address.
        </div>
      </div>
    );
  if (!data.reports.length)
    return (
      <div className="inner" style={{ paddingBottom: 48 }}>
        <div className="box muted">
          No reports recorded yet. <Link className="accent" href="/boundary">Run a boundary and record the first one →</Link>
        </div>
      </div>
    );
  const pol = new Map(data.policies.map((p) => [p.id, p]));
  return (
    <div className="strip inner" data-testid="reports-strip">
      {data.reports.slice(0, 12).map((r) => (
        <ReportCard key={r.id} r={r} p={pol.get(r.policyId)} />
      ))}
    </div>
  );
}
