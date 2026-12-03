"use client";

import { useState } from "react";
import artifacts from "@/lib/contracts/artifacts.json";
import { CHAIN } from "@/config/brand";
import { useWallet } from "@/components/wallet/WalletProvider";
import { useWalletModal } from "@/components/wallet/WalletButton";
import { explain, waitForReceipt } from "@/lib/client";
import { SLOW_TEXT } from "@/lib/cutoff/tx";

type Name = "ComvexCutoffRegistry" | "ComvexPriceGate";
type Done = { address: string; block: number; tx: string };

/* Deploys ComvexCutoffRegistry and ComvexPriceGate from the owner's wallet and prints what to paste into src/config/contracts.ts. */
export function DeployPanel() {
  const wallet = useWallet();
  const { open } = useWalletModal();
  const [done, setDone] = useState<Partial<Record<Name, Done>>>({});
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<Name | null>(null);
  const [slow, setSlow] = useState(false);

  async function deploy(name: Name) {
    setErr(null);
    setBusy(name);
    setSlow(false);
    const t = setTimeout(() => setSlow(true), 60_000);
    try {
      const hash = await wallet.sendTransaction({ data: artifacts.contracts[name].creation });
      const r = await waitForReceipt(hash, 300_000);
      if (!r.ok || !r.contractAddress) throw new Error("The deployment reverted.");
      setDone((d) => ({ ...d, [name]: { address: r.contractAddress!, block: r.blockNumber, tx: hash } }));
    } catch (e) {
      setErr(explain(e));
    } finally {
      clearTimeout(t);
      setBusy(null);
      setSlow(false);
    }
  }
  const reg = done.ComvexCutoffRegistry;
  const gate = done.ComvexPriceGate;
  return (
    <div className="box" style={{ display: "grid", gap: 14, maxWidth: 760 }} data-testid="deploy-panel">
      {(["ComvexCutoffRegistry", "ComvexPriceGate"] as const).map((n) => (
        <div key={n} style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", justifyContent: "space-between" }}>
          <span className="mono" style={{ fontSize: 13 }}>
            {n} · creation {(artifacts.contracts[n].creation.length - 2) / 2} bytes · sha256 {artifacts.contracts[n].sha256.slice(0, 12)}…
          </span>
          {!wallet.address ? (
            <button type="button" className="btn ghost sm" onClick={open}>
              Connect the owner wallet
            </button>
          ) : !wallet.onChain ? (
            <button type="button" className="btn ghost sm" onClick={wallet.switchNetwork}>
              Switch to {CHAIN.name}
            </button>
          ) : done[n] ? (
            <span className="tag ok">{done[n]!.address}</span>
          ) : (
            <button type="button" className="btn green sm" onClick={() => deploy(n)} disabled={busy !== null} data-testid={`deploy-${n}`}>
              {busy === n ? "Waiting for the receipt…" : `Deploy ${n}`}
            </button>
          )}
        </div>
      ))}
      {slow ? <p className="note">{SLOW_TEXT}</p> : null}
      {err ? <p className="note bad">{err}</p> : null}
      {reg || gate ? (
        <pre className="code" style={{ padding: 14, fontSize: 12.5 }} data-testid="deploy-out">
          {`registry: "${reg?.address ?? ""}",\ngate: "${gate?.address ?? ""}",\nblock: ${reg?.block ?? 0},\nregistryTx: "${reg?.tx ?? ""}",\ngateTx: "${gate?.tx ?? ""}",`}
        </pre>
      ) : null}
      <p className="faint" style={{ fontSize: 13 }}>
        Then paste the lines into DEPLOYED in src/config/contracts.ts, run npm run verify-deployment with both addresses and transactions, and verify the sources
        with the kit in referensi/explorer.
      </p>
    </div>
  );
}
