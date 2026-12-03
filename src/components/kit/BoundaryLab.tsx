"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Hex } from "viem";
import { FEEDS, ETH_USD_FEED, feedByAddress } from "@/config/feeds";
import { CHAIN, explorerAddress, shortAddress } from "@/config/brand";
import { CONTRACTS, gateLive, registryLive } from "@/config/contracts";
import { GATE_ABI } from "@/lib/abi";
import { gateCallData, standardOffsets, type Mode, type TargetSpec } from "@/lib/cutoff/boundary";
import { checkReportBits, submissionOf, submitData } from "@/lib/cutoff/tx";
import { useJson } from "@/lib/useJson";
import type { RegistryView } from "@/lib/server/registryTypesView";
import { useBoundary } from "@/components/kit/useBoundary";
import { Terminal } from "@/components/kit/Terminal";
import { WriteAction } from "@/components/kit/WriteAction";
import { useCopy } from "@/components/site/CaCopy";
import { CheckIcon, CopyIcon, DownloadIcon, PlayIcon } from "@/components/site/Icons";
import { dur } from "@/components/site/Live";

type Kind = TargetSpec["kind"];
const isHexStr = (v: string) => /^0x([0-9a-fA-F]{2})*$/.test(v);

function save(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function parseOffsets(text: string): number[] | null {
  const parts = text.split(/[\s,]+/).filter(Boolean);
  if (!parts.length || parts.length > 8) return null;
  const n = parts.map(Number);
  return n.every((x) => Number.isInteger(x) && x >= 0 && x <= 2_592_000) ? n : null;
}

/*
 * The boundary run: one policy (feed + maximum age), a target (the reference gate, a deployed contract, or candidate bytecode)
 * and up to 8 offsets after the latest round. /api/boundary runs each case as eth_call at one pinned block with a block-time
 * override, plus the live case; the page prints the result, offers the report and the exact requests as files, and prepares
 * submitReport() for the registry.
 */
export function BoundaryLab({ initialFeed, initialMaxAge }: { initialFeed?: string; initialMaxAge?: number }) {
  const [feedAddr, setFeedAddr] = useState<string>(feedByAddress(initialFeed ?? "")?.address ?? ETH_USD_FEED);
  const firstAge = initialMaxAge && Number.isInteger(initialMaxAge) && initialMaxAge >= 1 && initialMaxAge <= 604800 ? initialMaxAge : 60;
  const [ageText, setAgeText] = useState(String(firstAge));
  const maxAge = Number(ageText);
  const ageOk = Number.isInteger(maxAge) && maxAge >= 1 && maxAge <= 604800;
  const [offText, setOffText] = useState<string | null>(null);
  const offsetsText = offText ?? (ageOk ? standardOffsets(maxAge).join(", ") : "");
  const offsets = parseOffsets(offsetsText);
  const [kind, setKind] = useState<Kind>("gate");
  const [address, setAddress] = useState("");
  const [runtime, setRuntime] = useState("");
  const [callData, setCallData] = useState("");
  const [mode, setMode] = useState<Mode>(0);
  const [showReq, setShowReq] = useState(false);
  const [policyText, setPolicyText] = useState("");
  const feed = feedByAddress(feedAddr)!;
  const b = useBoundary();
  const { data: reg } = useJson<RegistryView>("/api/registry", 30_000);
  const reqText = useMemo(() => (b.out ? JSON.stringify(b.out.requests, null, 2) : ""), [b.out]);
  const { copied, copy } = useCopy(reqText);

  const target: TargetSpec | null =
    kind === "gate"
      ? { kind: "gate" }
      : !isHexStr(callData) || callData.length < 10
        ? null
        : kind === "address"
          ? /^0x[0-9a-fA-F]{40}$/.test(address)
            ? { kind: "address", address: address as Hex, callData: callData as Hex, mode }
            : null
          : isHexStr(runtime) && runtime.length > 2
            ? { kind: "bytecode", runtime: runtime as Hex, callData: callData as Hex, mode }
            : null;
  const ready = ageOk && offsets && target;

  const out = b.out;
  const r = out?.report;
  const matching = r ? (reg?.policies ?? []).filter((p) => p.feed.toLowerCase() === r.policy.feed.toLowerCase() && p.maxAge === r.policy.maxAge) : [];
  const chosen = /^\d+$/.test(policyText) ? Number(policyText) : (matching[matching.length - 1]?.id ?? null);
  const sub = r && out && chosen ? submissionOf(chosen, r, out.reportHash) : null;

  return (
    <div style={{ display: "grid", gap: 28, marginTop: 32 }}>
      <section id="setup" className="box" style={{ display: "grid", gap: 16 }}>
        <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
          <label className="field">
            Feed
            <select className="inp" value={feedAddr} onChange={(e) => setFeedAddr(e.target.value)} data-testid="boundary-feed">
              {FEEDS.map((f) => (
                <option key={f.address} value={f.address}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Maximum age (s)
            <input className="inp mono" inputMode="numeric" value={ageText} onChange={(e) => setAgeText(e.target.value.replace(/[^0-9]/g, ""))} aria-invalid={!ageOk} data-testid="boundary-maxage" />
          </label>
          <label className="field">
            Cases: seconds after the round (up to 8)
            <input className="inp mono" value={offsetsText} onChange={(e) => setOffText(e.target.value)} aria-invalid={!offsets} data-testid="boundary-offsets" />
          </label>
        </div>
        <div style={{ display: "grid", gap: 8 }}>
          <span className="field">Target</span>
          <div className="seg" role="group" aria-label="Target">
            {(
              [
                ["gate", "Reference gate"],
                ["address", "Deployed contract"],
                ["bytecode", "Candidate bytecode"],
              ] as const
            ).map(([k, t]) => (
              <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} data-testid={`target-${k}`}>
                {t}
              </button>
            ))}
          </div>
          <p className="muted" style={{ fontSize: 13 }}>
            {kind === "gate"
              ? gateLive()
                ? `ComvexPriceGate.readFresh(feed, maxAge): the reference guard, deployed at ${CONTRACTS.gate}.`
                : "ComvexPriceGate.readFresh(feed, maxAge): the reference guard. Until it is deployed, its runtime code is placed at a fixed address with a state override for the call only."
              : kind === "address"
                ? `A contract already on ${CHAIN.name}. The call data is what your contract runs when it reads the price; give the function that uses the guard.`
                : "Runtime bytecode that is not deployed yet (forge inspect <Contract> deployedBytecode). It is placed with a state override for the call only; a report from it is recorded as candidate code."}
          </p>
        </div>
        {kind !== "gate" ? (
          <div style={{ display: "grid", gap: 12 }}>
            {kind === "address" ? (
              <label className="field">
                Contract address
                <input className="inp mono" value={address} onChange={(e) => setAddress(e.target.value.trim())} placeholder="0x…" data-testid="boundary-address" />
              </label>
            ) : (
              <label className="field">
                Runtime bytecode (hex)
                <textarea className="inp" value={runtime} onChange={(e) => setRuntime(e.target.value.trim())} placeholder="0x6080…" data-testid="boundary-runtime" />
              </label>
            )}
            <label className="field">
              Call data (hex)
              <textarea className="inp" value={callData} onChange={(e) => setCallData(e.target.value.trim())} placeholder="0x…" data-testid="boundary-calldata" />
            </label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
              <button type="button" className="cx-btn" onClick={() => ageOk && setCallData(gateCallData(GATE_ABI, feed.address, maxAge))} data-testid="fill-gate-call">
                Fill with readFresh(feed, maxAge)
              </button>
              <div className="seg" role="group" aria-label="Verdict mode">
                <button type="button" aria-pressed={mode === 0} onClick={() => setMode(0)}>
                  Revert = refused
                </button>
                <button type="button" aria-pressed={mode === 1} onClick={() => setMode(1)}>
                  Returns bool
                </button>
              </div>
            </div>
          </div>
        ) : null}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
          <button type="button" className="btn green" disabled={!ready || b.busy} onClick={() => ready && b.run({ feed: feed.address, maxAge, offsets: offsets!, target: target! })} data-testid="boundary-run">
            <PlayIcon size={13} /> {b.busy ? "Running on the chain…" : "Run the boundary"}
          </button>
          <span className="muted" style={{ fontSize: 13 }}>
            Read only: nothing is signed or sent. A few runs per minute per network.
          </span>
        </div>
        {b.error ? (
          <p className="note bad" data-testid="boundary-error">
            {b.error}
          </p>
        ) : null}
      </section>

      <section id="result" style={{ display: "grid", gap: 14 }}>
        <h2 className="h2" style={{ marginTop: 0 }}>
          Result
        </h2>
        <div className="code">
          <div className="code-head">
            <span className="mono">boundary run</span>
            {r ? <span className={`tag ${r.passed ? "ok" : "no"}`}>{r.passed ? "every case as the rule expects" : "differs from the rule"}</span> : null}
          </div>
          <Terminal out={out} runKey={b.runs} testid="boundary-terminal" idle={["Run the boundary to see each case here."]} />
        </div>
        {r && out ? (
          <>
            <div className="scroll-x">
              <table className="tbl" data-testid="cases-table">
                <thead>
                  <tr>
                    <th>Case</th>
                    <th>Clock set to</th>
                    <th>Clock seen</th>
                    <th className="r">Data age</th>
                    <th>Expected</th>
                    <th>Got</th>
                    <th>Outcome</th>
                  </tr>
                </thead>
                <tbody>
                  {[...r.cases, r.live].map((c, i) => (
                    <tr key={i}>
                      <td className="mono">{c.offset === null ? "live" : `+${c.offset} s`}</td>
                      <td className="mono">{c.blockTime}</td>
                      <td className="mono">{c.evmTime ?? "—"}</td>
                      <td className="mono r">{dur(c.age)}</td>
                      <td>{c.expected ? "accept" : "refuse"}</td>
                      <td>
                        <span className={`tag ${c.pass ? "ok" : "no"}`}>{c.accepted ? "accept" : "refuse"}</span>
                      </td>
                      <td className="mono" style={{ fontSize: 12 }}>
                        {c.outcome}
                        {c.revert?.name ? ` · ${c.revert.name}(${c.revert.args.join(", ")})` : c.revert ? ` · ${c.revert.selector}` : ""}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <dl style={{ display: "grid", gridTemplateColumns: "max-content minmax(0,1fr)", gap: "6px 14px", fontSize: 13, margin: 0 }}>
              <dt className="faint">Source time</dt>
              <dd className="mono" style={{ margin: 0 }}>
                round {r.round.roundId} · updatedAt {r.round.updatedAt} ({new Date(r.round.updatedAt * 1000).toISOString()})
              </dd>
              <dt className="faint">Pinned block</dt>
              <dd className="mono" style={{ margin: 0 }}>
                {r.block} · time {r.blockTime}
              </dd>
              <dt className="faint">Target</dt>
              <dd className="mono" style={{ margin: 0, overflowWrap: "anywhere" }}>
                {r.target.placedWithOverride ? "code placed with a state override for these calls only" : r.target.address ? <a className="accent" href={explorerAddress(r.target.address)} target="_blank" rel="noreferrer">{r.target.address}</a> : "—"} · codehash {r.target.codeHash}
              </dd>
              <dt className="faint">Report hash</dt>
              <dd className="mono" style={{ margin: 0, overflowWrap: "anywhere" }} data-testid="report-hash">
                {out.reportHash} (keccak256 of the canonical JSON)
              </dd>
            </dl>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <button type="button" className="btn ghost sm" onClick={() => save(`comvex-report-${r.block}.json`, out.canonical)} data-testid="download-report">
                <DownloadIcon size={13} /> Report JSON
              </button>
              <button type="button" className="btn ghost sm" onClick={() => setShowReq((v) => !v)} data-testid="show-requests">
                {showReq ? "Hide" : "Show"} the {out.requests.length} JSON-RPC requests
              </button>
            </div>
            {showReq ? (
              <div className="code">
                <div className="code-head">
                  <span className="mono">send these to any {CHAIN.name} RPC to repeat the run</span>
                  <button type="button" className="cx-btn" onClick={copy}>
                    {copied ? <CheckIcon size={12} /> : <CopyIcon size={12} />} {copied ? "Copied" : "Copy"}
                  </button>
                </div>
                <pre data-testid="requests">{reqText}</pre>
              </div>
            ) : null}
          </>
        ) : null}
      </section>

      <section id="record" style={{ display: "grid", gap: 12 }}>
        <h2 className="h2" style={{ marginTop: 0 }}>
          Record the report
        </h2>
        <p className="muted" style={{ fontSize: 14 }}>
          The registry stores your results with the policy, the round and the code hash, recomputes what each case should have been, and, for a deployed target,
          runs the live case itself in the same transaction. Code placed with an override is recorded as candidate code (target 0) under its code hash.
        </p>
        {r ? (
          <div className="box" style={{ display: "grid", gap: 10 }}>
            <label className="field" style={{ maxWidth: 360 }}>
              Policy number (feed {feedByAddress(r.policy.feed)?.label ?? shortAddress(r.policy.feed)}, max age {r.policy.maxAge} s)
              <input className="inp mono" value={policyText} onChange={(e) => setPolicyText(e.target.value.replace(/[^0-9]/g, ""))} placeholder={matching.length ? `#${matching[matching.length - 1].id} (latest match)` : "none registered yet"} data-testid="record-policy" />
            </label>
            <p className="muted" style={{ fontSize: 13 }}>
              {!registryLive()
                ? "The registry is not deployed yet, so there are no policy numbers. The call data below uses the number you type."
                : matching.length
                  ? `Registered with this feed and limit: ${matching.map((p) => `#${p.id}`).join(", ")}.`
                  : "No policy with this feed and limit yet. "}
              {registryLive() && !matching.length ? (
                <Link className="accent" href={`/policy?feed=${r.policy.feed}&maxAge=${r.policy.maxAge}#register`}>
                  Register it first →
                </Link>
              ) : null}
            </p>
          </div>
        ) : null}
        <WriteAction
          testid="submit"
          title="submitReport"
          signature="submitReport((uint256 policyId, address target, bytes32 codeHash, bytes callData, uint8 mode, uint32[] offsets, uint16 acceptedBits, uint80 roundId, bytes32 reportHash))"
          args={
            sub
              ? [
                  { k: "policyId", v: String(sub.policyId) },
                  { k: "target", v: sub.target },
                  { k: "codeHash", v: sub.codeHash },
                  { k: "callData", v: `${(sub.callData.length - 2) / 2} bytes` },
                  { k: "mode", v: String(sub.mode) },
                  { k: "offsets", v: `[${sub.offsets.join(", ")}]` },
                  { k: "acceptedBits", v: `${sub.acceptedBits} (0b${sub.acceptedBits.toString(2)})` },
                  { k: "roundId", v: String(sub.roundId) },
                  { k: "reportHash", v: sub.reportHash },
                ]
              : [{ k: "needs", v: r ? "a policy number" : "a boundary run" }]
          }
          data={sub ? submitData(sub) : null}
          precheck={sub ? () => checkReportBits(sub) : undefined}
        />
      </section>
    </div>
  );
}
