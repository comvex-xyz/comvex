import "server-only";
import { decodeFunctionResult, encodeFunctionData, keccak256 } from "viem";
import { CONTRACTS, registryLive } from "@/config/contracts";
import { REGISTRY_ABI } from "@/lib/abi";
import { rpc } from "@/lib/feeds/rpc";
import { multicall } from "@/lib/server/chainread";
import { reportFromChain, policyFromChain, type ChainPolicy, type ChainReport } from "@/lib/cutoff/registryTypes";

/*
 * Reads ComvexCutoffRegistry through its own views (no log scans): counts, then every policy and the newest reports via
 * Multicall3. Reports never change once recorded, so a report read once is kept.
 */

export type { RegistryView } from "@/lib/server/registryTypesView";
import type { RegistryView, ReportRead } from "@/lib/server/registryTypesView";

const enc = (fn: string, args: readonly unknown[] = []) => encodeFunctionData({ abi: REGISTRY_ABI, functionName: fn, args } as never);
const dec = <T>(fn: string, raw: string | null): T | null => {
  if (!raw) return null;
  try {
    return decodeFunctionResult({ abi: REGISTRY_ABI, functionName: fn, data: raw as `0x${string}` }) as T;
  } catch {
    return null;
  }
};

const reportCache = new Map<number, ChainReport>();

async function call<T>(fn: string, args: readonly unknown[] = []): Promise<T> {
  const raw = await rpc<string>("eth_call", [{ to: CONTRACTS.registry, data: enc(fn, args) }, "latest"]);
  return decodeFunctionResult({ abi: REGISTRY_ABI, functionName: fn, data: raw as `0x${string}` }) as T;
}

/** The newest `limit` reports and up to 200 policies. */
export async function registryView(limit = 50): Promise<RegistryView> {
  if (!registryLive()) return { deployed: false, address: null, policyCount: 0, reportCount: 0, policies: [], reports: [], readAt: Date.now() };
  const [pc, rc] = await Promise.all([call<bigint>("policyCount"), call<bigint>("reportCount")]);
  const policyCount = Number(pc);
  const reportCount = Number(rc);
  const pIds = Array.from({ length: Math.min(policyCount, 200) }, (_, i) => i + 1);
  const rIds = Array.from({ length: Math.min(reportCount, limit) }, (_, i) => reportCount - i);
  const missing = rIds.filter((id) => !reportCache.has(id));
  const raws = await multicall([...pIds.map((id) => ({ to: CONTRACTS.registry, data: enc("getPolicy", [BigInt(id)]) })), ...missing.flatMap((id) => [{ to: CONTRACTS.registry, data: enc("getReport", [BigInt(id)]) }, { to: CONTRACTS.registry, data: enc("reportOffsets", [BigInt(id)]) }])]);
  const policies = pIds.map((id, i) => {
    const p = dec<Parameters<typeof policyFromChain>[1]>("getPolicy", raws[i]);
    return p ? policyFromChain(id, p) : null;
  }).filter((p): p is ChainPolicy => p !== null);
  missing.forEach((id, k) => {
    const r = dec<Parameters<typeof reportFromChain>[1]>("getReport", raws[pIds.length + 2 * k]);
    const o = dec<readonly number[]>("reportOffsets", raws[pIds.length + 2 * k + 1]);
    if (r && o) reportCache.set(id, reportFromChain(id, r, o));
  });
  const reports = rIds.map((id) => reportCache.get(id)).filter((r): r is ChainReport => Boolean(r));
  return { deployed: true, address: CONTRACTS.registry, policyCount, reportCount, policies, reports, readAt: Date.now() };
}

export async function readReport(id: number): Promise<ReportRead | null> {
  if (!registryLive() || !Number.isInteger(id) || id < 1) return null;
  const count = Number(await call<bigint>("reportCount"));
  if (id > count) return null;
  let report = reportCache.get(id);
  if (!report) {
    const [r, o] = await Promise.all([call<Parameters<typeof reportFromChain>[1]>("getReport", [BigInt(id)]), call<readonly number[]>("reportOffsets", [BigInt(id)])]);
    report = reportFromChain(id, r, o);
    reportCache.set(id, report);
  }
  const p = await call<Parameters<typeof policyFromChain>[1]>("getPolicy", [BigInt(report.policyId)]);
  // The target's code now, so the page can say whether the code that was tested is still the code at that address.
  let codeNow: ReportRead["codeNow"] = { hash: null, same: null };
  if (report.onChainCode) {
    const code = await rpc<string>("eth_getCode", [report.target, "latest"]).catch(() => null);
    if (typeof code === "string") {
      const hash = code === "0x" ? null : keccak256(code as `0x${string}`);
      codeNow = { hash, same: hash !== null && hash.toLowerCase() === report.codeHash.toLowerCase() };
    }
  }
  return { report, policy: policyFromChain(report.policyId, p), codeNow };
}
