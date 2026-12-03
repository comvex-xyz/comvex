import type { Metadata } from "next";
import { DocsShell } from "@/components/site/DocsShell";
import { PolicyBuilder } from "@/components/kit/PolicyBuilder";
import { pageMeta } from "@/lib/seo";
import { CHAIN } from "@/config/brand";

export const metadata: Metadata = pageMeta({
  path: "/policy",
  title: "Write a cutoff policy | Comvex",
  description: `Pick a Chainlink feed on ${CHAIN.name} and a maximum age, then download a Solidity guard and a Foundry test for the 59, 60 and 61 second boundary.`,
});

export default async function PolicyPage({ searchParams }: { searchParams: Promise<{ feed?: string; maxAge?: string }> }) {
  const sp = await searchParams;
  return (
    <DocsShell
      current="/policy"
      crumb="Kit · step 1"
      title="Write a cutoff policy"
      lede={
        <>
          A policy is one feed and one maximum age. Your contract accepts the feed&apos;s latest answer while its round is at most that many seconds old and refuses
          it from the next second on.
        </>
      }
      toc={[
        { id: "pick", t: "Feed and limit" },
        { id: "files", t: "Generated files" },
        { id: "register", t: "Register on chain" },
      ]}
    >
      <PolicyBuilder initialFeed={sp.feed} initialMaxAge={sp.maxAge ? Number(sp.maxAge) : undefined} />
    </DocsShell>
  );
}
