import type { Abi } from "viem";
import artifacts from "@/lib/contracts/artifacts.json";

/** ABIs of this build (src/lib/contracts/artifacts.json, generated from contracts/out by scripts/contracts-artifacts.mjs). */
export const REGISTRY_ABI = artifacts.contracts.ComvexCutoffRegistry.abi as Abi;
export const GATE_ABI = artifacts.contracts.ComvexPriceGate.abi as Abi;
export const GATE_RUNTIME = artifacts.contracts.ComvexPriceGate.runtime as `0x${string}`;
