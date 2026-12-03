/* Shape of /api/registry, shared by the server reader and the browser. */
import type { ChainPolicy, ChainReport } from "@/lib/cutoff/registryTypes";

export type RegistryView = { deployed: boolean; address: string | null; policyCount: number; reportCount: number; policies: ChainPolicy[]; reports: ChainReport[]; readAt: number };
export type ReportRead = { report: ChainReport; policy: ChainPolicy; codeNow: { hash: string | null; same: boolean | null } };
