import { BRAND, CHAIN, TOKEN, hasGithub } from "@/config/brand";
import { CONTRACTS, GATE_NAME, REGISTRY_NAME, gateLive, registryLive } from "@/config/contracts";
import { FEEDS, FEED_DIRECTORY_URL } from "@/config/feeds";
import { allowPublic, tooMany } from "@/lib/guard";
import { getStore } from "@/lib/server/store";
import { headBlock, rpcBatch } from "@/lib/server/chainread";
import { registryView } from "@/lib/server/registry";
import { ok } from "@/lib/server/respond";
import { deployCommit } from "@/lib/server/buildinfo";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/*
 * GET /api/proof: what anyone can check about this deployment in one request: chain id answered by the RPC, latest block, the
 * two contract addresses with whether code is there, the registry's policy and report counts (read from its views), the feed
 * list's source, the token address, the source repository and the commit of the private deploy repository (labelled as such).
 */
export async function GET(request: Request) {
  if (!(await allowPublic(getStore(), request, "proof", 20, 600))) return tooMany();
  let chainId: number | null = null;
  let latest: number | null = null;
  let codes: (string | null)[] = [null, null];
  try {
    latest = await headBlock();
    const zero = "0x0000000000000000000000000000000000000000";
    const r = await rpcBatch<string>([
      { method: "eth_chainId", params: [] },
      { method: "eth_getCode", params: [registryLive() ? CONTRACTS.registry : zero, "latest"] },
      { method: "eth_getCode", params: [gateLive() ? CONTRACTS.gate : zero, "latest"] },
    ]);
    chainId = typeof r[0] === "string" ? Number(BigInt(r[0])) : null;
    codes = [r[1], r[2]];
  } catch {
    // reported as null below
  }
  let registry: unknown = null;
  try {
    const v = await registryView(1000);
    if (v.deployed) registry = { policies: v.policyCount, reports: v.reportCount, passedOfRead: v.reports.filter((x) => x.passed).length, reportsRead: v.reports.length };
  } catch {
    // left null
  }
  const entry = (live: boolean, address: string, code: string | null, tx: string) =>
    live ? { address, hasCode: typeof code === "string" ? code.length > 2 : null, deployTx: tx || null, explorer: `${CHAIN.explorer}/address/${address}?tab=logs` } : { address: null, status: "not deployed yet" };
  return ok(
    {
      site: BRAND.url,
      chain: { name: CHAIN.name, expectedChainId: CHAIN.id, chainIdFromRpc: chainId, latestBlock: latest, explorer: CHAIN.explorer },
      contracts: {
        [REGISTRY_NAME]: entry(registryLive(), CONTRACTS.registry, codes[0], CONTRACTS.registryTx),
        [GATE_NAME]: entry(gateLive(), CONTRACTS.gate, codes[1], CONTRACTS.gateTx),
      },
      registry,
      feeds: { count: FEEDS.length, source: FEED_DIRECTORY_URL, note: "Chainlink proxies on Robinhood Chain; each answered description(), decimals() and latestRoundData() on chain when the list was built." },
      boundaryRun: "eth_call at one pinned block with block-time overrides (updatedAt + offset) and a clock probe; code that is not deployed is placed with a state override. POST /api/boundary returns the exact requests.",
      token: { symbol: BRAND.symbol, address: TOKEN.isLive ? BRAND.ca : null, status: TOKEN.isLive ? "live" : "TBA" },
      source: { repository: hasGithub ? BRAND.github : null, note: hasGithub ? "The public repository is a copy of the deployed code pushed separately (without private working notes); its commit ids differ from deployCommit." : null },
      deployCommit: deployCommit(),
      readAt: Date.now(),
    },
    10,
  );
}
