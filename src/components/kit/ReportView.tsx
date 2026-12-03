"use client";

import Link from "next/link";
import { useState } from "react";
import { keccak256, type Hex } from "viem";
import { CHAIN, explorerAddress } from "@/config/brand";
import { CONTRACTS, REGISTRY_NAME, gateLive, registryLive } from "@/config/contracts";
import { feedByAddress } from "@/config/feeds";
import { GATE_ABI } from "@/lib/abi";
import { gateCallData, type Mode } from "@/lib/cutoff/boundary";
import { useJson } from "@/lib/useJson";
import type { ReportRead } from "@/lib/server/registryTypesView";
import { useBoundary } from "@/components/kit/useBoundary";
import { Terminal } from "@/components/kit/Terminal";
import { dur } from "@/components/site/Live";
import { PlayIcon } from "@/components/site/Icons";

const verdict = (bits: number, i: number) => ((bits >> i) & 1 ? "accept" : "refuse");

/*
 * One recorded report, read from the registry now. The target's code is compared with the recorded code hash, and the same
 * cases can be run again on today's head block: the call data must hash to the recorded callDataHash (it is filled in for the
 * deployed reference gate and can be pasted for any other contract).
 */
export function ReportView({ id }: { id: string }) {
  const { data, error } = useJson<ReportRead>(registryLive() ? `/api/registry?report=${id}` : null, 0);
  const b = useBoundary();
  const [pasted, setPasted] = useState("");
  if (!registryLive())
    return (
      <div className="note" style={{ marginTop: 32 }}>
        {REGISTRY_NAME} is not deployed on {CHAIN.name} yet, so report #{id} cannot exist.
      </div>
    );
  if (!data) return <p className={error ? "note bad" : "muted"} style={{ marginTop: 32 }}>{error ?? `Reading report #${id} from the chain…`}</p>;
  const { report: r, policy: p, codeNow } = data;
  const feed = feedByAddress(p.feed);
  const isGate = gateLive() && r.target.toLowerCase() === CONTRACTS.gate.toLowerCase();
  const gateData = isGate ? gateCallData(GATE_ABI, p.feed as Hex, p.maxAge) : null;
  const candidate = (gateData ?? pasted) as Hex;
  const dataOk = /^0x([0-9a-fA-F]{2})+$/.test(candidate) && keccak256(candidate).toLowerCase() === r.callDataHash.toLowerCase();

  return (
    <div style={{ display: "grid", gap: 24, marginTop: 32 }} data-testid="report-view">
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        <span className={`tag ${r.passed ? "ok" : "no"}`}>{r.passed ? "every case as the rule expects" : "differs from the rule"}</span>
        <span className="tag">{r.onChainCode ? "deployed code" : "candidate code (not deployed when recorded)"}</span>
        {codeNow.same === true ? <span className="tag ok">code at the target is unchanged</span> : codeNow.same === false ? <span className="tag no">code at the target has changed</span> : null}
      </div>
      <dl style={{ display: "grid", gridTemplateColumns: "max-content minmax(0,1fr)", gap: "7px 16px", fontSize: 13.5, margin: 0 }}>
        <dt className="faint">Policy</dt>
        <dd style={{ margin: 0 }}>
          #{p.id} · {feed?.label ?? p.feed} · max age {dur(p.maxAge)}
        </dd>
        <dt className="faint">Round</dt>
        <dd className="mono" style={{ margin: 0, overflowWrap: "anywhere" }}>
          {r.roundId} · updatedAt {r.roundUpdatedAt} ({new Date(r.roundUpdatedAt * 1000).toISOString()})
        </dd>
        <dt className="faint">Target</dt>
        <dd className="mono" style={{ margin: 0, overflowWrap: "anywhere" }}>
          {r.onChainCode ? (
            <a className="accent" href={explorerAddress(r.target)} target="_blank" rel="noreferrer">
              {r.target}
            </a>
          ) : (
            "none (candidate code)"
          )}{" "}
          · codehash {r.codeHash}
        </dd>
        <dt className="faint">Call data hash</dt>
        <dd className="mono" style={{ margin: 0, overflowWrap: "anywhere" }}>
          {r.callDataHash} · mode {r.mode === 0 ? "revert = refused" : "returns bool"}
        </dd>
        <dt className="faint">Recorded</dt>
        <dd className="mono" style={{ margin: 0, overflowWrap: "anywhere" }}>
          {new Date(r.recordedAt * 1000).toISOString()} · L2 block {r.chainBlock} · by{" "}
          <a href={explorerAddress(r.reporter)} target="_blank" rel="noreferrer">
            {r.reporter}
          </a>
        </dd>
        <dt className="faint">Report hash</dt>
        <dd className="mono" style={{ margin: 0, overflowWrap: "anywhere" }}>
          {r.reportHash}
        </dd>
      </dl>
      <div className="scroll-x">
        <table className="tbl" data-testid="report-cases">
          <thead>
            <tr>
              <th>Case</th>
              <th>Reporter says</th>
              <th>Registry expects</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {r.offsets.map((o, i) => {
              const same = !(((r.acceptedBits ^ r.expectedBits) >> i) & 1);
              return (
                <tr key={i}>
                  <td className="mono">+{o} s</td>
                  <td>{verdict(r.acceptedBits, i)}</td>
                  <td>{verdict(r.expectedBits, i)}</td>
                  <td>
                    <span className={`tag ${same ? "ok" : "no"}`}>{same ? "same" : "differs"}</span>
                  </td>
                </tr>
              );
            })}
            <tr>
              <td className="mono">live</td>
              <td colSpan={3}>
                {r.liveRan ? (
                  <>
                    run by the registry at age {dur(r.liveAge)}: {r.liveAccepted ? "accepted" : "refused"}, rule says {r.liveExpected ? "accept" : "refuse"}{" "}
                    <span className={`tag ${r.liveAccepted === r.liveExpected ? "ok" : "no"}`}>{r.liveAccepted === r.liveExpected ? "same" : "differs"}</span>
                  </>
                ) : (
                  <span className="muted">not run: there was no deployed code to call</span>
                )}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <section className="box" style={{ display: "grid", gap: 10 }}>
        <strong style={{ fontWeight: 500 }}>Run these cases again now</strong>
        {!r.onChainCode ? (
          <p className="muted" style={{ fontSize: 13 }}>
            Candidate code is identified by its hash only; run it again on the{" "}
            <Link className="accent" href={`/boundary?feed=${p.feed}&maxAge=${p.maxAge}`}>
              boundary page
            </Link>{" "}
            with your bytecode and compare the code hash.
          </p>
        ) : (
          <>
            {!gateData ? (
              <label className="field">
                Call data (must hash to the recorded callDataHash)
                <textarea className="inp" value={pasted} onChange={(e) => setPasted(e.target.value.trim())} placeholder="0x…" />
              </label>
            ) : (
              <p className="muted" style={{ fontSize: 13 }}>
                Target is the reference gate: call data is readFresh(feed, maxAge), which matches the recorded hash.
              </p>
            )}
            <div>
              <button
                type="button"
                className="btn green sm"
                disabled={!dataOk || b.busy}
                onClick={() => b.run({ feed: p.feed as Hex, maxAge: p.maxAge, offsets: r.offsets, target: { kind: "address", address: r.target as Hex, callData: candidate, mode: r.mode as Mode } })}
                data-testid="rerun"
              >
                <PlayIcon size={12} /> {b.busy ? "Running…" : "Run again on the head block"}
              </button>
            </div>
            {b.error ? <p className="note bad">{b.error}</p> : null}
            {b.out ? (
              <div className="code">
                <Terminal out={b.out} runKey={b.runs} testid="rerun-terminal" idle={[]} />
              </div>
            ) : null}
          </>
        )}
      </section>
    </div>
  );
}
