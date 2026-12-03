import type { Metadata } from "next";
import { DocsShell } from "@/components/site/DocsShell";
import { BoundaryLab } from "@/components/kit/BoundaryLab";
import { pageMeta } from "@/lib/seo";
import { CHAIN } from "@/config/brand";

export const metadata: Metadata = pageMeta({
  path: "/boundary",
  title: "Run the boundary | Comvex",
  description: `Run a cutoff policy's 59, 60 and 61 second cases against live ${CHAIN.name} state with eth_call block-time overrides, then record the report on chain.`,
});

export default async function BoundaryPage({ searchParams }: { searchParams: Promise<{ feed?: string; maxAge?: string }> }) {
  const sp = await searchParams;
  return (
    <DocsShell
      current="/boundary"
      crumb="Kit · step 2"
      title="Run the boundary"
      lede={
        <>
          Each case is one eth_call at the same pinned block, with the clock the call sees set to the round&apos;s updatedAt plus the offset. The feed, its round and
          the code under test are the real ones; the live case runs with the real clock.
        </>
      }
      toc={[
        { id: "setup", t: "Policy and target" },
        { id: "result", t: "Result" },
        { id: "record", t: "Record the report" },
      ]}
    >
      <BoundaryLab initialFeed={sp.feed} initialMaxAge={sp.maxAge ? Number(sp.maxAge) : undefined} />
    </DocsShell>
  );
}
