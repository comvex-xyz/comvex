import Link from "next/link";
import { feedByAddress } from "@/config/feeds";
import { shortAddress } from "@/config/brand";
import type { ChainPolicy, ChainReport } from "@/lib/cutoff/registryTypes";

const verdict = (bits: number, i: number) => ((bits >> i) & 1 ? "accept" : "refuse");

/** One recorded report: policy, case results against the registry's own expected bits, live case, reporter. */
export function ReportCard({ r, p }: { r: ChainReport; p: ChainPolicy | undefined }) {
  const feed = p ? feedByAddress(p.feed) : null;
  return (
    <Link href={`/reports/${r.id}`} className="card" data-testid={`report-${r.id}`} style={{ minHeight: 0 }}>
      <div className="cap" style={{ display: "grid", gap: 10 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
          <span className="mono">Report #{r.id}</span>
          <span className={`tag ${r.passed ? "ok" : "no"}`}>{r.passed ? "as the rule expects" : "differs from the rule"}</span>
        </div>
        <span className="muted" style={{ fontSize: 14 }}>
          Policy #{r.policyId} · {feed?.label ?? (p ? shortAddress(p.feed) : "?")} · max age {p?.maxAge ?? "?"} s
        </span>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {r.offsets.map((o, i) => {
            const same = ((r.acceptedBits ^ r.expectedBits) >> i) & 1 ? false : true;
            return (
              <span key={i} className={`tag ${same ? "ok" : "no"}`}>
                +{o}s {verdict(r.acceptedBits, i)}
              </span>
            );
          })}
          {r.liveRan ? <span className={`tag ${r.liveAccepted === r.liveExpected ? "ok" : "no"}`}>live {r.liveAge}s {r.liveAccepted ? "accept" : "refuse"}</span> : <span className="tag">candidate code</span>}
        </div>
        <span className="faint mono" style={{ fontSize: 11.5 }}>
          {r.onChainCode ? `target ${shortAddress(r.target)}` : "code not deployed"} · by {shortAddress(r.reporter)} · L2 block {r.chainBlock.toLocaleString("en-US")}
        </span>
      </div>
    </Link>
  );
}
