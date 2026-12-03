"use client";

import Link from "next/link";
import { CHAIN, explorerAddress, shortAddress } from "@/config/brand";
import { REGISTRY_NAME } from "@/config/contracts";
import { feedByAddress } from "@/config/feeds";
import { useJson } from "@/lib/useJson";
import type { RegistryView } from "@/lib/server/registryTypesView";
import { ReportCard } from "@/components/kit/ReportCard";
import { dur } from "@/components/site/Live";

/** Every policy and the newest 50 reports, read from ComvexCutoffRegistry's own views through /api/registry. */
export function ReportsList() {
  const { data, error } = useJson<RegistryView>("/api/registry", 20_000);
  if (!data) return <p className="muted" style={{ marginTop: 32 }}>{error ?? "Reading the registry…"}</p>;
  if (!data.deployed)
    return (
      <div className="note" style={{ marginTop: 32 }} data-testid="registry-not-deployed">
        {REGISTRY_NAME} is not deployed on {CHAIN.name} yet, so there are no policies or reports to list. Policies and boundary runs work now; their call data
        is shown on each page, ready for when the registry has an address.
      </div>
    );
  const pol = new Map(data.policies.map((p) => [p.id, p]));
  return (
    <div style={{ display: "grid", gap: 28, marginTop: 32 }}>
      <p className="muted" style={{ fontSize: 14 }} data-testid="registry-counts">
        {data.policyCount} {data.policyCount === 1 ? "policy" : "policies"} and {data.reportCount} {data.reportCount === 1 ? "report" : "reports"} on{" "}
        <a className="accent" href={explorerAddress(data.address ?? "")} target="_blank" rel="noreferrer">
          {REGISTRY_NAME}
        </a>
        .
      </p>
      <section id="reports" style={{ display: "grid", gap: 12 }}>
        <h2 className="h2" style={{ marginTop: 0 }}>
          Reports
        </h2>
        {data.reports.length ? (
          <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))" }} data-testid="reports-grid">
            {data.reports.map((r) => (
              <ReportCard key={r.id} r={r} p={pol.get(r.policyId)} />
            ))}
          </div>
        ) : (
          <div className="box muted">
            No reports yet.{" "}
            <Link className="accent" href="/boundary">
              Run a boundary and record the first one →
            </Link>
          </div>
        )}
      </section>
      <section id="policies" style={{ display: "grid", gap: 12 }}>
        <h2 className="h2" style={{ marginTop: 0 }}>
          Policies
        </h2>
        {data.policies.length ? (
          <div className="scroll-x">
            <table className="tbl" data-testid="policies-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Feed</th>
                  <th className="r">Max age</th>
                  <th>Author</th>
                  <th>Registered</th>
                </tr>
              </thead>
              <tbody>
                {data.policies.map((p) => (
                  <tr key={p.id}>
                    <td className="mono">{p.id}</td>
                    <td>
                      <Link className="accent" href={`/boundary?feed=${p.feed}&maxAge=${p.maxAge}`}>
                        {feedByAddress(p.feed)?.label ?? shortAddress(p.feed)}
                      </Link>
                    </td>
                    <td className="r mono">{dur(p.maxAge)}</td>
                    <td className="mono">
                      <a href={explorerAddress(p.author)} target="_blank" rel="noreferrer">
                        {shortAddress(p.author)}
                      </a>
                    </td>
                    <td className="mono faint">{new Date(p.createdAt * 1000).toISOString().slice(0, 16).replace("T", " ")} UTC</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="box muted">
            No policies yet.{" "}
            <Link className="accent" href="/policy#register">
              Register one →
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
