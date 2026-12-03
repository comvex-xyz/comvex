import type { Metadata } from "next";
import Link from "next/link";
import { DocsShell } from "@/components/site/DocsShell";
import { pageMeta } from "@/lib/seo";
import { BRAND, CHAIN } from "@/config/brand";
import { CONTRACTS, GATE_OVERRIDE_ADDRESS, CANDIDATE_OVERRIDE_ADDRESS, gateLive, registryLive } from "@/config/contracts";
import { FEEDS } from "@/config/feeds";

export const metadata: Metadata = pageMeta({
  path: "/docs",
  title: "How Comvex works | Comvex",
  description: `The cutoff rule, the generated guard and test, how the boundary runs with eth_call block-time overrides on ${CHAIN.name}, what the registry checks, and the HTTP API.`,
});

const TOC = [
  { id: "rule", t: "The rule" },
  { id: "guard", t: "The generated guard" },
  { id: "boundary", t: "The boundary run" },
  { id: "registry", t: "The registry" },
  { id: "limits", t: "What is not claimed" },
  { id: "api", t: "HTTP API" },
  { id: "wallet", t: "Wallet and RPC" },
];

export default function DocsPage() {
  return (
    <DocsShell current="/docs" crumb="Reference · docs" title="How Comvex works" lede={`${BRAND.slogan} ${BRAND.tagline}`} toc={TOC}>
      <div className="prose">
        <h2 id="rule" className="h2">
          The rule
        </h2>
        <p>
          A cutoff policy is a pair: one Chainlink feed on {CHAIN.name} and one maximum age in seconds. The age of a price is <code>block.timestamp - updatedAt</code> of
          the feed&apos;s latest round. The rule accepts while <code>age &lt;= maxAge</code> and refuses when <code>age &gt; maxAge</code>. So with 60 seconds, a round 60
          seconds old is still accepted and one 61 seconds old is refused. Off-by-one mistakes live exactly there, which is why the boundary is tested at{" "}
          <code>maxAge - 1</code>, <code>maxAge</code> and <code>maxAge + 1</code>.
        </p>
        <p>
          A round stamped later than the block (<code>updatedAt &gt; block.timestamp</code>), a round with <code>updatedAt == 0</code>, and a non-positive answer are refused
          as well. The site reads {FEEDS.length} feeds; most of them publish on a 0.5% move or once every 24 hours, so a short maximum age refuses most of the time. The{" "}
          <Link href="/feeds">feeds page</Link> shows how often.
        </p>

        <h2 id="guard" className="h2">
          The generated guard
        </h2>
        <p>
          The <Link href="/policy">policy page</Link> writes two files in your browser: <code>src/&lt;Name&gt;Cutoff.sol</code> with a library (the feed, the limit and
          the decimals as constants, <code>freshPrice()</code>, custom errors <code>StalePrice</code>, <code>FutureRound</code>, <code>EmptyRound</code>,{" "}
          <code>NonPositiveAnswer</code>) and a small guard contract, and <code>test/&lt;Name&gt;Cutoff.t.sol</code>, a Foundry test of the three cases plus a fuzz test. On
          any chain the test puts a stand-in feed at the real address with <code>vm.etch</code>; on a {CHAIN.name} fork it uses the real feed and its real round and only
          moves the clock with <code>vm.warp</code>.
        </p>
        <p>
          The repository keeps one output of the generator (ETH / USD, 60 s) under <code>contracts/src/generated</code> and <code>contracts/test/generated</code>;{" "}
          <code>forge test</code> compiles and runs it, and <code>npm test</code> checks the generator still writes exactly those bytes.
        </p>

        <h2 id="boundary" className="h2">
          The boundary run
        </h2>
        <p>
          <Link href="/boundary">The boundary page</Link> (and <code>POST /api/boundary</code>) pins the head block, reads the feed&apos;s latest round and the target&apos;s
          code at that block, then sends one batch of <code>eth_call</code> requests at the same block. Each case sets the block time with the fourth parameter of{" "}
          <code>eth_call</code> (block overrides) to <code>updatedAt + offset</code>; a tiny clock contract in the same batch returns <code>TIMESTAMP</code>, and the run is
          rejected if the node did not apply the override. The live case runs without an override.
        </p>
        <ul>
          <li>
            Reference gate: <code>ComvexPriceGate.readFresh(feed, maxAge)</code>.{" "}
            {gateLive() ? `Deployed at ${CONTRACTS.gate}.` : `Until it is deployed, its runtime code is placed at ${GATE_OVERRIDE_ADDRESS} with a state override for the call only.`}
          </li>
          <li>Deployed contract: any address on {CHAIN.name} with your call data. Mode 0 counts a revert as refused; mode 1 reads a returned bool.</li>
          <li>
            Candidate bytecode: runtime code placed at {CANDIDATE_OVERRIDE_ADDRESS} for the call only. Its report is recorded as candidate code under its code hash.
          </li>
        </ul>
        <p>
          The answer contains the report (canonical JSON, keys sorted), its keccak256 hash, and the exact JSON-RPC requests. Send them to any {CHAIN.name} endpoint that
          supports block overrides and you get the same answers for that block.
        </p>

        <h2 id="registry" className="h2">
          The registry
        </h2>
        <p>
          <code>ComvexCutoffRegistry</code> {registryLive() ? `(${CONTRACTS.registry})` : "(not deployed yet)"} keeps policies and reports. It has no owner, admin, fee, pause or
          upgrade and holds no funds; records cannot be changed. When a report is submitted the contract itself:
        </p>
        <ul>
          <li>computes the expected verdict of every case from the policy&apos;s maximum age;</li>
          <li>checks that the feed knows the round (getRoundData) and stores the round&apos;s real updatedAt;</li>
          <li>for a deployed target, checks that its code hash is the one in the report and runs the live case in the same transaction (capped gas, bounded return data);</li>
          <li>stores the L2 block number from ArbSys, the reporter and the report hash.</li>
        </ul>
        <p>
          The case results themselves (which offsets were accepted) are the reporter&apos;s statement, tied to the report hash: a contract cannot move its own clock. Anyone
          can repeat them from the requests, and a report whose results differ from the rule is recorded and shown as differing.{" "}
          <code>checkPolicy</code> and <code>checkReport</code> return the reasons a write would be refused, and every page shows them before a wallet opens.
        </p>

        <h2 id="limits" className="h2">
          What is not claimed
        </h2>
        <ul>
          <li>A passing boundary says the code under test treats age correctly at those offsets for that round. It says nothing about the price itself, other checks, or other code paths.</li>
          <li>Block-time overrides depend on the RPC node; the run refuses to judge when the clock probe shows the override was ignored.</li>
          <li>Feed heartbeats shown as documented come from Chainlink&apos;s directory; measured rhythm covers only the rounds read.</li>
          <li>{BRAND.name} is not affiliated with Robinhood or Chainlink.</li>
        </ul>

        <h2 id="api" className="h2">
          HTTP API
        </h2>
        <ul>
          <li>
            <code>GET /api/feeds</code>: every feed with age and rhythm of the last 8 rounds. <code>?address=0x…&amp;depth=48</code> for one feed.
          </li>
          <li>
            <code>POST /api/boundary</code> with <code>{`{"feed":"0x…","maxAge":60,"offsets":[59,60,61],"target":{"kind":"gate"}}`}</code>. Targets:{" "}
            <code>{`{"kind":"address","address","callData","mode"}`}</code> or <code>{`{"kind":"bytecode","runtime","callData","mode"}`}</code>.
          </li>
          <li>
            <code>GET /api/registry</code> (policies + newest reports), <code>?report=&lt;n&gt;</code> for one. <code>GET /api/abi</code> for both ABIs.
          </li>
          <li>
            <code>GET /api/proof</code> and <code>GET /api/health</code>; <a href="/llms.txt">llms.txt</a> for a plain summary.
          </li>
        </ul>
        <p>Every route is rate limited per network; the boundary run allows a few runs per minute.</p>

        <h2 id="wallet" className="h2">
          Wallet and RPC
        </h2>
        <p>
          Writes go from your own wallet; the site adds {CHAIN.name} (chain {CHAIN.id}) when you connect, estimates gas with a 30% margin, sets EIP-1559 fees and checks
          your ETH balance before the wallet opens. If a wallet shows no activity 60 seconds after you sign, set its {CHAIN.name} RPC to{" "}
          <code>https://rpc.mainnet.chain.robinhood.com</code> and try again.
        </p>
      </div>
    </DocsShell>
  );
}
