import { BRAND, CHAIN, TOKEN, hasGithub } from "@/config/brand";
import { CONTRACTS, gateLive, registryLive } from "@/config/contracts";
import { FEEDS, FEED_DIRECTORY_URL } from "@/config/feeds";

export const dynamic = "force-static";

export function GET() {
  const lines = [
    `# ${BRAND.name}`,
    "",
    `> ${BRAND.slogan} ${BRAND.tagline} A cutoff policy is one Chainlink feed on ${CHAIN.name} and one maximum age in seconds: a contract accepts the feed's latest answer while block.timestamp - updatedAt <= maxAge and refuses it after. ${BRAND.name} writes a Solidity guard and a Foundry test for a policy, runs the boundary (maxAge - 1, maxAge, maxAge + 1 seconds after the latest round, plus the live age) as eth_call at one pinned block with block-time overrides against the real feed, and records reports on ComvexCutoffRegistry, which recomputes the expected verdicts, checks the round and the code hash, and runs the live case itself. ${BRAND.symbol} is not needed; token features are a Concept. Not affiliated with Robinhood or Chainlink.`,
    "",
    `Network: ${CHAIN.name} (chain ${CHAIN.id}), gas ETH`,
    `Token: ${BRAND.symbol} (${TOKEN.isLive ? BRAND.ca : "address not published yet"}); not needed to use ${BRAND.name}`,
    `Feeds: ${FEEDS.length} Chainlink proxies from ${FEED_DIRECTORY_URL} · live ages and measured rhythm: ${BRAND.url}/feeds · JSON: ${BRAND.url}/api/feeds (one feed: ?address=0x…&depth=48)`,
    `Write a policy (guard + Foundry test): ${BRAND.url}/policy`,
    `Run the boundary: ${BRAND.url}/boundary · API: POST ${BRAND.url}/api/boundary {"feed":"0x…","maxAge":60,"target":{"kind":"gate"}} (targets: gate | address {address, callData, mode} | bytecode {runtime, callData, mode})`,
    `Reports on chain: ${BRAND.url}/reports · JSON: ${BRAND.url}/api/registry (one report: ?report=<n>) · ABI: ${BRAND.url}/api/abi`,
    `Docs: ${BRAND.url}/docs`,
    `Proof of deployment: ${BRAND.url}/api/proof · Health: ${BRAND.url}/api/health`,
    `ComvexCutoffRegistry: ${registryLive() ? CONTRACTS.registry : "not deployed yet"}`,
    `ComvexPriceGate: ${gateLive() ? CONTRACTS.gate : "not deployed yet"}`,
    ...(hasGithub ? [`Source: ${BRAND.github}`] : []),
    ...(BRAND.hasX ? [`X: ${BRAND.x}`] : []),
  ];
  return new Response(lines.join("\n") + "\n", { headers: { "content-type": "text/plain; charset=utf-8" } });
}
