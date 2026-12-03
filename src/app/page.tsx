import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { BRAND, CHAIN } from "@/config/brand";
import { FEEDS } from "@/config/feeds";
import { FAQ } from "@/lib/faq";
import { appLd, faqLd, pageMeta, HOME_DESCRIPTION, HOME_TITLE } from "@/lib/seo";
import { LineField } from "@/components/site/Lines";
import { Reveal } from "@/components/site/Reveal";
import { ArrowRight, ChevronDown } from "@/components/site/Icons";
import { HeroWindow } from "@/components/home/HeroWindow";
import { FeedMarquee } from "@/components/home/FeedMarquee";
import { HomeRhythm } from "@/components/home/HomeRhythm";
import { ReportsStrip } from "@/components/home/ReportsStrip";
import { REGISTRY_NAME, registryLive } from "@/config/contracts";

export const metadata: Metadata = pageMeta({ path: "/", title: HOME_TITLE, description: HOME_DESCRIPTION });

/* Small line-art panels for the kit cards: drawn here, no stock art. */
function ArtPolicy() {
  return (
    <svg viewBox="0 0 360 160" width="100%" height="100%" aria-hidden="true">
      <rect x="28" y="30" width="200" height="34" rx="6" fill="none" stroke="rgba(255,255,255,.16)" />
      <text x="42" y="52" fill="#f2f4f1" fontSize="13" fontFamily="var(--font-mono)">ETH / USD</text>
      <path d="M210 44l6 6 6-6" stroke="#9aa39c" fill="none" />
      <rect x="28" y="80" width="120" height="34" rx="6" fill="rgba(204,255,0,.08)" stroke="rgba(204,255,0,.4)" />
      <text x="42" y="102" fill="#ccff00" fontSize="13" fontFamily="var(--font-mono)">max age 60 s</text>
      <path d="M250 47 C 290 47, 290 97, 330 97" stroke="#ccff00" strokeOpacity=".5" fill="none" />
      <circle cx="330" cy="97" r="4" fill="#ccff00" />
    </svg>
  );
}
function ArtCode() {
  const rows = [
    ["library ", "EthUsdMax60Cutoff", " {"],
    ["  uint256 constant ", "MAX_AGE", " = 60;"],
    ["  function ", "freshPrice", "() ..."],
    ["    if (age > MAX_AGE)", "", ""],
    ["      revert ", "StalePrice", "(age, MAX_AGE);"],
  ];
  return (
    <svg viewBox="0 0 360 160" width="100%" height="100%" aria-hidden="true">
      {rows.map((r, i) => (
        <text key={i} x="26" y={36 + i * 22} fontSize="12" fontFamily="var(--font-mono)">
          <tspan fill="#9aa39c">{r[0]}</tspan>
          <tspan fill="#ccff00">{r[1]}</tspan>
          <tspan fill="#9aa39c">{r[2]}</tspan>
        </text>
      ))}
    </svg>
  );
}
function ArtCases() {
  const c = [
    { t: "+59 s", ok: true },
    { t: "+60 s", ok: true },
    { t: "+61 s", ok: false },
  ];
  return (
    <svg viewBox="0 0 360 160" width="100%" height="100%" aria-hidden="true">
      <line x1="24" x2="336" y1="110" y2="110" stroke="rgba(255,255,255,.16)" />
      <line x1="224" x2="224" y1="40" y2="124" stroke="#fff" strokeDasharray="4 4" />
      {c.map((k, i) => (
        <g key={i}>
          <circle cx={150 + i * 74} cy="110" r="5" fill={k.ok ? "#ccff00" : "#ff8a7a"} />
          <rect x={118 + i * 74} y="58" width="64" height="26" rx="4" fill={k.ok ? "rgba(204,255,0,.08)" : "rgba(255,138,122,.1)"} stroke={k.ok ? "rgba(204,255,0,.4)" : "rgba(255,138,122,.4)"} />
          <text x={150 + i * 74} y="75" textAnchor="middle" fontSize="11.5" fontFamily="var(--font-mono)" fill={k.ok ? "#ccff00" : "#ff8a7a"}>
            {k.t}
          </text>
        </g>
      ))}
      <text x="24" y="140" fontSize="11" fontFamily="var(--font-mono)" fill="#66706a">round</text>
    </svg>
  );
}
function ArtRecord() {
  return (
    <svg viewBox="0 0 360 160" width="100%" height="100%" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect x={40 + i * 100} y="56" width="80" height="48" rx="6" fill="none" stroke={i === 2 ? "rgba(204,255,0,.5)" : "rgba(255,255,255,.16)"} />
          <text x={80 + i * 100} y="84" textAnchor="middle" fontSize="11" fontFamily="var(--font-mono)" fill={i === 2 ? "#ccff00" : "#9aa39c"}>
            {["policy", "report", "live case"][i]}
          </text>
          {i < 2 ? <path d={`M${120 + i * 100} 80h20`} stroke="rgba(255,255,255,.3)" /> : null}
        </g>
      ))}
    </svg>
  );
}

const STEPS = [
  { href: "/policy", cls: "c3", t: "Write the policy", d: "Pick one of the 63 Chainlink feeds on Robinhood Chain and a maximum age. That pair is the whole policy.", art: <ArtPolicy /> },
  { href: "/policy#files", cls: "c3", t: "Download the guard and its test", d: "A Solidity library and guard with the feed and the limit as constants, and a Foundry test for the 59, 60 and 61 second cases.", art: <ArtCode /> },
  { href: "/boundary", cls: "c3", t: "Run the boundary on live state", d: "eth_call at one pinned block with the clock moved to the round time plus each offset. Your deployed contract, candidate bytecode or the reference gate.", art: <ArtCases /> },
  { href: "/reports", cls: "c3", t: "Record the report", d: `${REGISTRY_NAME} recomputes the expected verdicts, checks the round and the code hash, and runs the live case itself.`, art: <ArtRecord /> },
];

export default function Home() {
  return (
    <>
      <JsonLd data={[appLd, faqLd(FAQ)]} />
      <div className="frame">
        <section className="sec hero">
          <div className="hero-lines">
            <LineField />
          </div>
          <div className="inner">
            <div className="hero-copy">
              <Link href="/feeds" className="chip" data-testid="hero-chip">
                Feeds read on {CHAIN.name}
                <span className="val">{FEEDS.length} live</span>
              </Link>
              <h1 className="h-display" style={{ marginTop: 22 }}>
                {BRAND.slogan}
              </h1>
              <p className="hero-sub">
                {BRAND.tagline} Pick a <b>real Chainlink feed</b> and a <b>maximum age</b>, download the guard and its Foundry test, then run the <b>59, 60 and 61 second</b> boundary against live chain state.
              </p>
              <div className="hero-cta">
                <Link href="/policy" className="btn solid">
                  Write a policy <ArrowRight size={14} />
                </Link>
                <Link href="/boundary" className="btn ghost">
                  Run the boundary
                </Link>
              </div>
              <div className="hero-meta">
                <span>No wallet needed to read or run</span>
                <span>·</span>
                <span>Every request shown</span>
                <span>·</span>
                <span>{registryLive() ? "Reports recorded on chain" : "Report registry not deployed yet"}</span>
              </div>
            </div>
            <div className="hero-window">
              <HeroWindow />
            </div>
          </div>
        </section>

        <section className="sec">
          <FeedMarquee />
        </section>

        <section className="sec">
          <div className="inner sh">
            <Reveal as="h2">
              A cutoff is one number. <span className="dim">Trusting it takes three cases and a record.</span>
            </Reveal>
            <Link href="/docs" className="btn ghost">
              How it works
            </Link>
          </div>
          <div className="inner bento">
            {STEPS.map((s, i) => (
              <Link key={s.t} href={s.href} className={`card ${s.cls}`} data-reveal="" style={{ ["--d" as string]: i }}>
                <div className="art">{s.art}</div>
                <div className="cap">
                  <h3>{s.t}</h3>
                  <p>{s.d}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className="sec">
          <div className="inner sh">
            <Reveal as="h2">
              The heartbeat a feed really keeps. <span className="dim">Measured from its own round history, not from the documentation.</span>
            </Reveal>
          </div>
          <HomeRhythm />
        </section>

        <section className="sec">
          <div className="inner sh">
            <Reveal as="h2">
              Reports on chain. <span className="dim">Each one names its round, its code hash and what the registry saw live.</span>
            </Reveal>
            <Link href="/reports" className="btn ghost">
              All reports
            </Link>
          </div>
          <ReportsStrip />
        </section>

        <section className="sec">
          <div className="inner faq">
            <h2>Questions builders ask</h2>
            <div>
              {FAQ.map((f) => (
                <details key={f.q}>
                  <summary>
                    {f.q}
                    <ChevronDown size={16} />
                  </summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="sec">
          <div className="inner band">
            <LineField className="l" n={26} w={900} h={300} seed={11} pulses={1} />
            <h2>
              Find the second your contract stops trusting a price.
              <br />
              <span className="muted">Before a stale round finds it for you.</span>
            </h2>
            <div className="acts">
              <Link href="/policy" className="btn solid">
                Write a policy <ArrowRight size={14} />
              </Link>
              <Link href="/feeds" className="btn ghost">
                See feed ages
              </Link>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
