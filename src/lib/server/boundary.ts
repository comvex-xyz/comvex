import "server-only";
import { CHAIN } from "@/config/brand";
import { CANDIDATE_OVERRIDE_ADDRESS, CONTRACTS, GATE_OVERRIDE_ADDRESS, gateLive } from "@/config/contracts";
import { GATE_ABI, GATE_RUNTIME } from "@/lib/abi";
import { rpcBatchRaw } from "@/lib/feeds/rpc";
import type { Env } from "@/lib/cutoff/boundary";

/** The boundary run's environment on the server: this build's gate, the configured Robinhood Chain endpoint. */
export function serverEnv(): Env {
  return {
    chainId: CHAIN.id,
    gateAddress: gateLive() ? (CONTRACTS.gate as `0x${string}`) : null,
    gateRuntime: GATE_RUNTIME,
    gateOverrideAddress: GATE_OVERRIDE_ADDRESS,
    candidateOverrideAddress: CANDIDATE_OVERRIDE_ADDRESS,
    gateAbi: GATE_ABI,
    batch: rpcBatchRaw,
  };
}
