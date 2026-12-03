import type { Metadata } from "next";
import { DocsShell } from "@/components/site/DocsShell";
import { CaBox } from "@/components/site/CaCopy";
import { BRAND, CHAIN, LAUNCHPAD, TOKEN, buyUrl, chartUrl } from "@/config/brand";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  path: "/token",
  title: `${BRAND.symbol} | ${BRAND.name}`,
  description: `${BRAND.symbol} is the ${BRAND.name} token on ${CHAIN.name}. Policies, boundary runs and reports work without it; token features are a Concept.`,
});

export default function TokenPage() {
  const chart = chartUrl(BRAND.ca);
  return (
    <DocsShell
      current="/token"
      crumb="Reference · token"
      title={`${BRAND.symbol}, the ${BRAND.name} token`}
      lede={`Token name ${BRAND.tokenName}, ticker ${BRAND.symbol}, on ${CHAIN.name} (gas ETH). Launchpad: ${TOKEN.isLive ? LAUNCHPAD.name : "TBA"}.`}
      toc={[
        { id: "address", t: "Contract address" },
        { id: "features", t: "Token features" },
      ]}
    >
      <section id="address" className="box" style={{ display: "grid", gap: 14, marginTop: 32 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <img src="/brand/mark-tile.webp?v=5726b9d6" alt={`${BRAND.symbol} token logo`} width={52} height={52} style={{ borderRadius: 8 }} data-testid="token-logo" />
          <div>
            <p style={{ fontSize: 20 }}>{BRAND.tokenName}</p>
            <p className="label">{BRAND.symbol}</p>
          </div>
        </div>
        <span className="label">Contract address</span>
        <CaBox testid="token-ca" />
        <p className="muted" style={{ fontSize: 14 }}>
          {TOKEN.isLive ? "This is the only address of the token. Anything else using the name is not it." : "Not published yet. Until it is, any address claiming to be the token is not it."} {BRAND.name} never sends direct
          messages first.
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          {TOKEN.isLive ? (
            <a className="btn green" href={buyUrl()} target="_blank" rel="noreferrer">
              Open on the launchpad
            </a>
          ) : (
            <span className="btn ghost" aria-disabled="true">
              Launchpad link at launch
            </span>
          )}
          {chart ? (
            <a className="btn ghost" href={chart} target="_blank" rel="noreferrer">
              Chart on DEXTools
            </a>
          ) : null}
        </div>
      </section>
      <section id="features" className="box" style={{ display: "grid", gap: 12, marginTop: 16 }}>
        <p style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <strong style={{ fontWeight: 500 }}>Token features</strong> <span className="concept">Concept</span>
        </p>
        <ul className="prose" style={{ margin: 0 }}>
          <li>Pay for hosted boundary runs across many feeds and many versions of a contract with {BRAND.symbol}, run on a schedule instead of by hand.</li>
        </ul>
        <p className="muted" style={{ fontSize: 14 }}>
          Not built. Today the boundary run on this site is free, the generated Foundry test runs on your own machine, and recording a report costs only gas. None
          of it needs {BRAND.symbol}. Nothing here is a promise of price, returns or any payout, and nothing here is advice.
        </p>
      </section>
    </DocsShell>
  );
}
