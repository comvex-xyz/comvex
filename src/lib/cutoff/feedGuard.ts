import { FEEDS, feedByAddress, type FeedInfo } from "@/config/feeds";

/*
 * The only feeds the site reads: the Chainlink proxies in config/feeds.ts (Chainlink's directory for Robinhood Chain, each
 * checked on chain when the list was built). Feeds are never discovered from logs, so a contract that emits AnswerUpdated or
 * answers description() cannot appear here. Labels always come from this list, never from the contract.
 */
export const MAX_FEEDS_PER_READ = 64;

export function allowedFeeds(list: readonly { address: string }[]): FeedInfo[] {
  const out: FeedInfo[] = [];
  const seen = new Set<string>();
  for (const f of list) {
    const known = typeof f?.address === "string" ? feedByAddress(f.address) : null;
    if (!known || seen.has(known.address)) continue;
    seen.add(known.address);
    out.push(known); // the allowlist's own entry: label, decimals and heartbeat from the list, not from the caller
    if (out.length >= MAX_FEEDS_PER_READ) break;
  }
  return out;
}

export const ALL_FEEDS = allowedFeeds(FEEDS);
