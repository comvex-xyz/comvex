"use client";

import { Fragment, useState, type ReactNode } from "react";
import { CHAIN, explorerTx, shortAddress } from "@/config/brand";
import { CONTRACTS, REGISTRY_NAME, registryLive } from "@/config/contracts";
import { useWallet } from "@/components/wallet/WalletProvider";
import { useWalletModal } from "@/components/wallet/WalletButton";
import { reasonsOf } from "@/lib/cutoff/reasons";
import { SLOW_TEXT, sendAndWait } from "@/lib/cutoff/tx";
import { explain } from "@/lib/client";
import { useCopy } from "@/components/site/CaCopy";
import { CheckIcon, CopyIcon, SendIcon } from "@/components/site/Icons";

type Events = Awaited<ReturnType<typeof sendAndWait>>["events"];

/*
 * One write to ComvexCutoffRegistry, shown as a dry run first: the contract, the function, its arguments and the exact call data,
 * plus the registry's own check (checkPolicy / checkReport) when it is deployed. None of that needs a wallet. Signing opens the
 * connected wallet with the same call data; gas and fees come from the site's estimate and the balance is checked first.
 */
export function WriteAction({
  title,
  signature,
  args,
  data,
  precheck,
  onDone,
  disabled,
  disabledText,
  testid,
  children,
}: {
  title: string;
  signature: string;
  args: { k: string; v: string }[];
  data: string | null;
  precheck?: () => Promise<bigint>;
  onDone?: (hash: string, events: Events) => void;
  disabled?: boolean;
  disabledText?: string;
  testid: string;
  children?: ReactNode;
}) {
  const wallet = useWallet();
  const { open } = useWalletModal();
  const deployed = registryLive();
  const [check, setCheck] = useState<{ bits: bigint | null; err: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; hash?: string } | null>(null);
  const { copied, copy } = useCopy(data ?? "");

  async function runCheck() {
    if (!precheck) return;
    try {
      setCheck({ bits: await precheck(), err: null });
    } catch (e) {
      setCheck({ bits: null, err: explain(e) });
    }
  }

  async function sign() {
    if (!data) return;
    if (!wallet.address) {
      open();
      return;
    }
    setBusy(true);
    setSlow(false);
    setMsg(null);
    try {
      if (precheck) {
        const bits = await precheck();
        if (bits !== 0n) throw new Error(`The registry would refuse: ${reasonsOf(bits).map((r) => r.text.toLowerCase()).join("; ")}.`);
      }
      const { hash, events } = await sendAndWait(wallet.sendTransaction, { data }, () => setSlow(true));
      setMsg({ ok: true, text: `Recorded in ${hash.slice(0, 12)}…`, hash });
      wallet.refreshBalance();
      onDone?.(hash, events);
    } catch (e) {
      setMsg({ ok: false, text: explain(e) });
    } finally {
      setBusy(false);
      setSlow(false);
    }
  }

  return (
    <div className="box" style={{ display: "grid", gap: 12 }} data-testid={testid}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
        <strong style={{ fontWeight: 500 }}>{title}</strong>
        <span className="tag">dry run · no wallet needed</span>
      </div>
      {children}
      <dl style={{ display: "grid", gridTemplateColumns: "max-content minmax(0,1fr)", gap: "6px 14px", margin: 0, fontSize: 13 }}>
        <dt className="faint">to</dt>
        <dd className="mono" style={{ margin: 0, overflowWrap: "anywhere" }}>
          {deployed ? `${REGISTRY_NAME} ${CONTRACTS.registry}` : `${REGISTRY_NAME} (not deployed yet)`}
        </dd>
        <dt className="faint">function</dt>
        <dd className="mono" style={{ margin: 0, overflowWrap: "anywhere" }}>
          {signature}
        </dd>
        {args.map((a) => (
          <Fragment key={a.k}>
            <dt className="faint">
              {a.k}
            </dt>
            <dd className="mono" style={{ margin: 0, overflowWrap: "anywhere" }}>
              {a.v}
            </dd>
          </Fragment>
        ))}
        <dt className="faint">value</dt>
        <dd className="mono" style={{ margin: 0 }}>
          0 ETH (gas only, paid in ETH on {CHAIN.name})
        </dd>
      </dl>
      <div className="code">
        <div className="code-head">
          <span className="mono">call data · {data ? `${(data.length - 2) / 2} bytes` : "—"}</span>
          <button type="button" className="cx-btn" onClick={copy} disabled={!data} data-testid={`${testid}-copy`}>
            {copied ? <CheckIcon size={12} /> : <CopyIcon size={12} />} {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <pre data-testid={`${testid}-calldata`} style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", maxHeight: 160 }}>
          {data ?? "Fill in the fields above."}
        </pre>
      </div>
      {deployed && precheck ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <button type="button" className="btn ghost sm" onClick={runCheck} disabled={!data || disabled} data-testid={`${testid}-check`}>
            Ask the registry first (eth_call)
          </button>
          {check ? (
            check.err ? (
              <span className="bad-t" style={{ fontSize: 13 }}>
                {check.err}
              </span>
            ) : check.bits === 0n ? (
              <span className="tag ok" data-testid={`${testid}-ok`}>the registry would accept this</span>
            ) : (
              <span className="bad-t" style={{ fontSize: 13 }} data-testid={`${testid}-reasons`}>
                Would be refused: {reasonsOf(check.bits ?? 0n).map((r) => r.text.toLowerCase()).join("; ")}.
              </span>
            )
          ) : null}
        </div>
      ) : null}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
        <button type="button" className="btn green" onClick={sign} disabled={!deployed || !data || busy || disabled} data-testid={`${testid}-sign`}>
          <SendIcon size={14} /> {busy ? "Waiting for the wallet…" : wallet.address ? "Sign in wallet" : "Connect a wallet to sign"}
        </button>
        {!deployed ? <span className="muted" style={{ fontSize: 13 }}>Signing opens once {REGISTRY_NAME} has an address on {CHAIN.name}. The call data above is final.</span> : null}
        {deployed && disabled && disabledText ? <span className="muted" style={{ fontSize: 13 }}>{disabledText}</span> : null}
        {wallet.address ? <span className="faint mono" style={{ fontSize: 12 }}>from {shortAddress(wallet.address)}</span> : null}
      </div>
      {slow ? <p className="note">{SLOW_TEXT}</p> : null}
      {msg ? (
        <p className={`note ${msg.ok ? "g" : "bad"}`} data-testid={`${testid}-msg`}>
          {msg.text}{" "}
          {msg.hash ? (
            <a href={explorerTx(msg.hash)} target="_blank" rel="noreferrer" className="accent">
              View on explorer
            </a>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
