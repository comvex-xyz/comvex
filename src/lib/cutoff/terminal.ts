import type { BoundaryOutcome, CaseResult } from "@/lib/cutoff/boundary";
import { feedByAddress } from "@/config/feeds";

/* The lines of a boundary run as a terminal shows them (home window and /boundary). Every value comes from the report. */
export type TermLine = { text: string; cls?: "pass" | "fail" | "faint" };

const verdict = (b: boolean) => (b ? "accept" : "refuse");
const utc = (t: number) => new Date(t * 1000).toISOString().replace("T", " ").slice(0, 19) + " UTC";

function caseLine(c: CaseResult, tag: string): TermLine {
  const why = c.revert?.name ? ` ${c.revert.name}(${c.revert.args.join(", ")})` : c.outcome === "reverted" ? " reverted" : "";
  return {
    text: `[${c.pass ? "PASS" : "FAIL"}] ${tag.padEnd(5)} age ${String(c.age).padStart(6)} s  expected ${verdict(c.expected)}  got ${verdict(c.accepted)}${why}`,
    cls: c.pass ? "pass" : "fail",
  };
}

export function terminalLines(out: BoundaryOutcome): TermLine[] {
  const r = out.report;
  const feed = feedByAddress(r.policy.feed);
  const target = r.target.kind === "gate" ? "reference gate" : r.target.kind === "address" ? r.target.address ?? "" : "candidate bytecode";
  const lines: TermLine[] = [
    { text: `$ comvex boundary --feed "${feed?.label ?? r.policy.feed}" --max-age ${r.policy.maxAge} --target ${target}`, cls: "faint" },
    { text: `chain ${r.chainId} · block ${r.block.toLocaleString("en-US")} (${utc(r.blockTime)})` },
    { text: `round ${r.round.roundId} updated ${utc(r.round.updatedAt)}` },
    { text: `rule: ${r.policy.rule}`, cls: "faint" },
  ];
  for (const c of r.cases) lines.push(caseLine(c, `+${c.offset}`));
  lines.push(caseLine(r.live, "live"));
  const good = r.cases.filter((c) => c.pass).length + (r.live.pass ? 1 : 0);
  lines.push({ text: `${good} of ${r.cases.length + 1} as the rule expects · report ${out.reportHash.slice(0, 18)}…`, cls: r.passed ? "pass" : "fail" });
  return lines;
}
