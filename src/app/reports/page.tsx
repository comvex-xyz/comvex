import type { Metadata } from "next";
import { DocsShell } from "@/components/site/DocsShell";
import { ReportsList } from "@/components/kit/ReportsList";
import { pageMeta } from "@/lib/seo";
import { CHAIN } from "@/config/brand";

export const metadata: Metadata = pageMeta({
  path: "/reports",
  title: "Cutoff reports on chain | Comvex",
  description: `Cutoff policies and boundary reports recorded on ComvexCutoffRegistry on ${CHAIN.name}, with the registry's own expected verdicts and live case.`,
});

export default function ReportsPage() {
  return (
    <DocsShell
      current="/reports"
      crumb="Kit · step 3"
      title="Reports on chain"
      lede="Every policy and the newest reports, read from the registry's own views. A report shows what the reporter's run returned, what the rule expects for each case as the registry computed it, and the live case the registry ran itself."
      toc={[
        { id: "reports", t: "Reports" },
        { id: "policies", t: "Policies" },
      ]}
    >
      <ReportsList />
    </DocsShell>
  );
}
