"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { FEEDS, ETH_USD_FEED, feedByAddress, type FeedInfo } from "@/config/feeds";
import { generate, suggestName, validName } from "@/lib/cutoff/generate";
import { refusedShare } from "@/lib/cutoff/rhythm";
import { checkPolicyBits, registerData } from "@/lib/cutoff/tx";
import { useJson } from "@/lib/useJson";
import type { RegistryView } from "@/lib/server/registryTypesView";
import { LiveDot, dur, useFeeds } from "@/components/site/Live";
import { ageNow, useTick } from "@/components/home/HeroWindow";
import { WriteAction } from "@/components/kit/WriteAction";
import { useCopy } from "@/components/site/CaCopy";
import { CheckIcon, CopyIcon, DownloadIcon, PlayIcon } from "@/components/site/Icons";

const PRESETS = [60, 300, 3600, 86400, 90000];
const KINDS: { k: FeedInfo["kind"]; t: string }[] = [
  { k: "crypto", t: "Crypto and stablecoins" },
  { k: "stock", t: "Stocks and ETFs" },
  { k: "rate", t: "Exchange rates" },
];

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name.split("/").pop() ?? name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function FileView({ path, text, testid }: { path: string; text: string; testid: string }) {
  const { copied, copy } = useCopy(text);
  return (
    <div className="code" data-testid={testid}>
      <div className="code-head">
        <span className="mono">{path}</span>
        <span style={{ display: "flex", gap: 6 }}>
          <button type="button" className="cx-btn" onClick={copy}>
            {copied ? <CheckIcon size={12} /> : <CopyIcon size={12} />} {copied ? "Copied" : "Copy"}
          </button>
          <button type="button" className="cx-btn" onClick={() => download(path, text)} data-testid={`${testid}-download`}>
            <DownloadIcon size={12} /> Download
          </button>
        </span>
      </div>
      <pre>{text}</pre>
    </div>
  );
}

/*
 * Policy authoring: one feed + one maximum age. Writes the guard and its Foundry test in the browser (lib/cutoff/generate.ts, the
 * same code `npm test` checks against the copy forge compiles), shows how often this policy would have refused in the feed's
 * recent rhythm, and prepares registerPolicy() as a dry run.
 */
export function PolicyBuilder({ initialFeed, initialMaxAge }: { initialFeed?: string; initialMaxAge?: number }) {
  const [feedAddr, setFeedAddr] = useState<string>(feedByAddress(initialFeed ?? "")?.address ?? ETH_USD_FEED);
  const [maxAge, setMaxAge] = useState<number>(initialMaxAge && initialMaxAge >= 1 && initialMaxAge <= 604800 ? Math.floor(initialMaxAge) : 60);
  const [ageText, setAgeText] = useState(String(maxAge));
  const feed = feedByAddress(feedAddr)!;
  const [nameEdit, setNameEdit] = useState<string | null>(null);
  const name = nameEdit ?? suggestName(feed.label, maxAge);
  const [tab, setTab] = useState<"guard" | "test" | "run">("guard");
  const { data: snap } = useFeeds();
  const now = useTick(1000);
  const { data: reg } = useJson<RegistryView>("/api/registry", 30_000);

  const gen = useMemo(() => {
    try {
      return { out: generate({ name, feed: feed.address, feedLabel: feed.label, decimals: feed.decimals, maxAge, heartbeat: feed.heartbeat }), err: null };
    } catch (e) {
      return { out: null, err: e instanceof Error ? e.message : String(e) };
    }
  }, [name, feed, maxAge]);

  const row = snap?.feeds.find((f) => f.address === feed.address);
  const age = ageNow(row?.age, snap?.readAt, now);
  const share = row?.updatedAt && snap ? refusedShare([row.updatedAt, ...row.history], snap.blockTime, maxAge) : null;
  const label = name.slice(0, 64);
  const same = reg?.policies.filter((p) => p.feed.toLowerCase() === feed.address.toLowerCase() && p.maxAge === maxAge) ?? [];

  const setAge = (v: string) => {
    setAgeText(v);
    const n = Number(v);
    if (Number.isInteger(n) && n >= 1 && n <= 604800) setMaxAge(n);
  };
  const ageBad = !(Number.isInteger(Number(ageText)) && Number(ageText) >= 1 && Number(ageText) <= 604800);

  return (
    <div style={{ display: "grid", gap: 28, marginTop: 32 }}>
      <section id="pick" className="box" style={{ display: "grid", gap: 16 }}>
        <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
          <label className="field">
            Feed (Chainlink, {FEEDS.length} on Robinhood Chain)
            <select className="inp" value={feedAddr} onChange={(e) => setFeedAddr(e.target.value)} data-testid="policy-feed">
              {KINDS.map((k) => (
                <optgroup key={k.k} label={k.t}>
                  {FEEDS.filter((f) => f.kind === k.k).map((f) => (
                    <option key={f.address} value={f.address}>
                      {f.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="field">
            Maximum age in seconds (1 to 604,800)
            <input className="inp mono" inputMode="numeric" value={ageText} onChange={(e) => setAge(e.target.value.replace(/[^0-9]/g, ""))} aria-invalid={ageBad} data-testid="policy-maxage" />
          </label>
          <label className="field">
            Name in the generated code
            <input className="inp mono" value={name} onChange={(e) => setNameEdit(e.target.value.replace(/[^A-Za-z0-9]/g, "").slice(0, 40))} aria-invalid={!validName(name)} data-testid="policy-name" />
          </label>
        </div>
        <div className="seg" role="group" aria-label="Presets">
          {PRESETS.map((p) => (
            <button key={p} type="button" aria-pressed={p === maxAge} onClick={() => setAge(String(p))}>
              {dur(p)}
            </button>
          ))}
        </div>
        <div style={{ display: "grid", gap: 6, gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", fontSize: 13 }} data-testid="policy-facts">
          <div>
            <span className="faint">Feed address</span>
            <div className="mono" style={{ overflowWrap: "anywhere" }}>{feed.address}</div>
          </div>
          <div>
            <span className="faint">Latest round age now</span>
            <div className="mono" style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <LiveDot off={age === null} bad={age !== null && age > maxAge} /> {age !== null ? `${dur(age)} · ${age > maxAge ? "refused" : "accepted"} now` : "reading…"}
            </div>
          </div>
          <div>
            <span className="faint">Documented heartbeat / deviation</span>
            <div className="mono">
              {dur(feed.heartbeat)} / {feed.deviation}%
            </div>
          </div>
          <div>
            <span className="faint">Measured over the last {row?.rhythm?.rounds ?? "…"} rounds</span>
            <div className="mono">
              median {dur(row?.rhythm?.median)} · longest {dur(row?.rhythm?.longest)}
            </div>
          </div>
        </div>
        {share !== null ? (
          <p className={`note ${share > 0.5 ? "" : "g"}`} data-testid="policy-share">
            In the window read ({dur(row?.rhythm?.spanSeconds)}), a contract with this policy would have refused this feed {(share * 100).toFixed(1)}% of the time.
            {share > 0.5 ? " Most of the time, then: a short maximum age on a feed that updates on deviation or once a day makes the contract stop more often than it runs. That can be the right call; it should be a chosen one." : ""}
          </p>
        ) : null}
      </section>

      <section id="files" style={{ display: "grid", gap: 12 }}>
        <h2 className="h2" style={{ marginTop: 0 }}>
          Generated files
        </h2>
        <p className="muted" style={{ fontSize: 14 }}>
          Written in your browser from the feed and the limit above. The repository compiles one output of this generator (ETH / USD, 60 s) and runs its test in
          forge, on a stand-in feed and on a Robinhood Chain fork.
        </p>
        {gen.err ? <p className="note bad">{gen.err}</p> : null}
        <div className="seg" role="tablist" aria-label="Files">
          <button type="button" role="tab" aria-selected={tab === "guard"} onClick={() => setTab("guard")}>
            {gen.out?.guardFile ?? "guard"}
          </button>
          <button type="button" role="tab" aria-selected={tab === "test"} onClick={() => setTab("test")} data-testid="tab-test">
            {gen.out?.testFile ?? "test"}
          </button>
          <button type="button" role="tab" aria-selected={tab === "run"} onClick={() => setTab("run")}>
            How to run
          </button>
        </div>
        {gen.out ? (
          tab === "guard" ? (
            <FileView path={gen.out.guardFile} text={gen.out.guard} testid="file-guard" />
          ) : tab === "test" ? (
            <FileView path={gen.out.testFile} text={gen.out.test} testid="file-test" />
          ) : (
            <FileView path="commands.sh" text={gen.out.commands.join("\n")} testid="file-commands" />
          )
        ) : null}
        <div>
          <Link className="btn ghost" href={`/boundary?feed=${feed.address}&maxAge=${maxAge}`} data-testid="policy-to-boundary">
            <PlayIcon size={13} /> Run this policy&apos;s boundary on live state
          </Link>
        </div>
      </section>

      <section id="register" style={{ display: "grid", gap: 12 }}>
        <h2 className="h2" style={{ marginTop: 0 }}>
          Register the policy on chain
        </h2>
        <p className="muted" style={{ fontSize: 14 }}>
          Optional. A registered policy gets a number that boundary reports point to. Anyone can register the same feed and limit again; the registry keeps every
          entry with its author.
          {same.length ? ` Already registered with this feed and limit: ${same.map((p) => `#${p.id}`).join(", ")}.` : ""}
        </p>
        <WriteAction
          testid="register"
          title="registerPolicy"
          signature="registerPolicy(address feed, uint32 maxAge, string label)"
          args={[
            { k: "feed", v: `${feed.address} (${feed.label})` },
            { k: "maxAge", v: `${maxAge}` },
            { k: "label", v: JSON.stringify(label) },
          ]}
          data={ageBad ? null : registerData(feed.address, maxAge, label)}
          precheck={() => checkPolicyBits(feed.address, maxAge, label)}
        />
      </section>
    </div>
  );
}
