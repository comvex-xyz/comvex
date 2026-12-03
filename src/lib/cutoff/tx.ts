"use client";

import { decodeEventLog, encodeFunctionData, type Hex } from "viem";
import { REGISTRY_ABI } from "@/lib/abi";
import { CONTRACTS } from "@/config/contracts";
import { read, waitForReceipt, type ReceiptLog } from "@/lib/client";
import type { BoundaryReport } from "@/lib/cutoff/boundary";

/* Calldata builders, pre-checks and receipt parsing for ComvexCutoffRegistry, shared by the policy page, the boundary page and the dry runs. */

export const ZERO = "0x0000000000000000000000000000000000000000" as const;

export const encodeRegistry = (fn: string, args: readonly unknown[]) => encodeFunctionData({ abi: REGISTRY_ABI, functionName: fn, args } as never) as Hex;

export type Submission = {
  policyId: bigint;
  target: Hex;
  codeHash: Hex;
  callData: Hex;
  mode: number;
  offsets: number[];
  acceptedBits: number;
  roundId: bigint;
  reportHash: Hex;
};

/** The submission for a boundary report. Code placed with an override (not deployed) is recorded as candidate code (target 0). */
export function submissionOf(policyId: number, report: BoundaryReport, reportHash: Hex): Submission {
  const t = report.target;
  return {
    policyId: BigInt(policyId),
    target: (t.placedWithOverride || !t.address ? ZERO : t.address) as Hex,
    codeHash: t.codeHash as Hex,
    callData: t.callData as Hex,
    mode: t.mode,
    offsets: report.cases.map((c) => c.offset ?? 0),
    acceptedBits: report.acceptedBits,
    roundId: BigInt(report.round.roundId),
    reportHash,
  };
}

export const registerData = (feed: string, maxAge: number, label: string) => encodeRegistry("registerPolicy", [feed, maxAge, label]);
export const submitData = (s: Submission) => encodeRegistry("submitReport", [s]);

export async function checkPolicyBits(feed: string, maxAge: number, label: string) {
  return read<bigint>({ to: CONTRACTS.registry, abi: REGISTRY_ABI, fn: "checkPolicy", args: [feed, maxAge, label] });
}
export async function checkReportBits(s: Submission) {
  return read<bigint>({ to: CONTRACTS.registry, abi: REGISTRY_ABI, fn: "checkReport", args: [s] });
}

/** Decodes the registry's own logs from a receipt. */
export function registryEvents(logs: ReceiptLog[]) {
  const out: { eventName: string; args: Record<string, unknown> }[] = [];
  for (const l of logs) {
    if (l.address.toLowerCase() !== CONTRACTS.registry.toLowerCase()) continue;
    try {
      const d = decodeEventLog({ abi: REGISTRY_ABI, data: l.data as Hex, topics: l.topics as [Hex, ...Hex[]] });
      out.push({ eventName: String(d.eventName), args: d.args as unknown as Record<string, unknown> });
    } catch {
      // not one of ours
    }
  }
  return out;
}

/**
 * Sends one write through the connected wallet and waits for its receipt. `onSlow` fires once if 60 s pass without a hash or a
 * receipt (some wallets never broadcast after a failed preflight of their own).
 */
export async function sendAndWait(send: (tx: { to?: string; data: string; value?: bigint }) => Promise<string>, tx: { to?: string; data: string }, onSlow: () => void) {
  const slow = setTimeout(onSlow, 60_000);
  try {
    const hash = await send({ to: CONTRACTS.registry, ...tx });
    const receipt = await waitForReceipt(hash, 180_000);
    if (!receipt.ok) throw new Error(`The transaction ${hash.slice(0, 10)}… was included but reverted.`);
    return { hash, receipt, events: registryEvents(receipt.logs) };
  } finally {
    clearTimeout(slow);
  }
}

export const SLOW_TEXT =
  "No receipt after 60 s. The wallet may not have broadcast the transaction: open its activity list. If it shows nothing, set the wallet's Robinhood Chain RPC to https://rpc.mainnet.chain.robinhood.com and try again.";
