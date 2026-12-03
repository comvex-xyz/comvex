import Link from "next/link";
import { BRAND, CHAIN, hasGithub } from "@/config/brand";
import { CONTRACTS, gateLive, registryLive } from "@/config/contracts";
import { CaBox } from "@/components/site/CaCopy";
import { Mark } from "@/components/site/Mark";
import { BlockChip } from "@/components/site/Live";

const COLS = [
  { h: "Kit", links: [{ href: "/policy", t: "Write a policy" }, { href: "/boundary", t: "Run the boundary" }, { href: "/feeds", t: "Feed ages" }, { href: "/reports", t: "Reports on chain" }] },
  { h: "Docs", links: [{ href: "/docs", t: "How it works" }, { href: "/docs#guard", t: "The generated guard" }, { href: "/docs#registry", t: "The registry" }, { href: "/docs#api", t: "HTTP API" }] },
  { h: "Proof", links: [{ href: "/api/proof", t: "/api/proof" }, { href: "/api/health", t: "/api/health" }, { href: "/api/feeds", t: "/api/feeds" }, { href: "/llms.txt", t: "llms.txt" }] },
];

export function SiteFooter() {
  const raw = (h: string) => h.startsWith("/api") || h.endsWith(".txt");
  return (
    <footer className="frame">
      <div className="ftr">
        <div className="ftr-cols">
          <div style={{ display: "grid", gap: 18, alignContent: "start" }}>
            <Mark size={26} />
            <p className="muted" style={{ maxWidth: 360, fontSize: 15, lineHeight: "23px" }}>
              {BRAND.slogan} {BRAND.tagline}
            </p>
            <div style={{ maxWidth: 400 }}>
              <CaBox testid="ca-footer" />
            </div>
          </div>
          {COLS.map((c) => (
            <div key={c.h}>
              <h4>{c.h}</h4>
              {c.links.map((l) =>
                raw(l.href) ? (
                  <a key={l.href} href={l.href}>
                    {l.t}
                  </a>
                ) : (
                  <Link key={l.href} href={l.href}>
                    {l.t}
                  </Link>
                ),
              )}
            </div>
          ))}
          <div>
            <h4>Contracts</h4>
            {registryLive() ? (
              <a href={`${CHAIN.explorer}/address/${CONTRACTS.registry}`} target="_blank" rel="noreferrer">
                Cutoff registry
              </a>
            ) : (
              <span className="it faint">Registry: not deployed yet</span>
            )}
            {gateLive() ? (
              <a href={`${CHAIN.explorer}/address/${CONTRACTS.gate}`} target="_blank" rel="noreferrer">
                Price gate
              </a>
            ) : (
              <span className="it faint">Gate: not deployed yet</span>
            )}
            <Link href="/token">{BRAND.symbol}</Link>
            {BRAND.hasX ? (
              <a href={BRAND.x} target="_blank" rel="noreferrer">
                X {BRAND.xHandle}
              </a>
            ) : null}
            {hasGithub ? (
              <a href={BRAND.github} target="_blank" rel="noreferrer">
                Source code
              </a>
            ) : null}
          </div>
        </div>
        <div className="ftr-base">
          <BlockChip />
          <span>
            © 2026 {BRAND.name} · {CHAIN.name} ({CHAIN.id}) · Not affiliated with Robinhood or Chainlink.
          </span>
        </div>
      </div>
    </footer>
  );
}
