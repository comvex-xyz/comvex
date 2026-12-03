import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DocsShell } from "@/components/site/DocsShell";
import { ReportView } from "@/components/kit/ReportView";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return pageMeta({ path: `/reports/${id}`, title: `Report #${id} | Comvex`, description: `Boundary report #${id} on ComvexCutoffRegistry: cases, expected verdicts, live case, round and code hash.` });
}

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[1-9]\d{0,8}$/.test(id)) notFound();
  return (
    <DocsShell current="/reports" crumb="Kit · report" title={`Report #${id}`} lede="Read from the registry now. Every value below is the chain's.">
      <ReportView id={id} />
    </DocsShell>
  );
}
