import type { Metadata } from "next";
import { DocsShell } from "@/components/site/DocsShell";
import { FeedsTable } from "@/components/kit/FeedsTable";
import { pageMeta } from "@/lib/seo";
import { CHAIN } from "@/config/brand";
import { FEEDS, FEED_DIRECTORY_URL, FEEDS_CHECKED } from "@/config/feeds";

export const metadata: Metadata = pageMeta({
  path: "/feeds",
  title: "Feed ages on Robinhood Chain | Comvex",
  description: `The live age of every Chainlink feed on ${CHAIN.name} and the update rhythm it really keeps, measured from its own round history.`,
});

export default function FeedsPage() {
  return (
    <DocsShell
      current="/feeds"
      crumb="Kit · feeds"
      title="Feed ages, measured"
      lede={
        <>
          All {FEEDS.length} Chainlink feeds on {CHAIN.name}, read through Multicall3 at one block: the latest round&apos;s age, the heartbeat the directory
          documents, and the intervals between the last rounds as the chain recorded them. Click a feed for 48 rounds of history. List from{" "}
          <a className="accent" href={FEED_DIRECTORY_URL} target="_blank" rel="noreferrer">
            Chainlink&apos;s directory
          </a>
          , checked on chain {FEEDS_CHECKED}.
        </>
      }
    >
      <FeedsTable />
    </DocsShell>
  );
}
