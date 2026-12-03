import { isAddress } from "@/config/brand";

/*
 * COMVEX's own contracts on Robinhood Chain (chain 4663), deployed by the owner on 3 Dec 2026 and checked with
 * `npm run verify-deployment` (MATCH) and source-verified on the explorer.
 *   registry  ComvexCutoffRegistry (+ internal library ComvexAgeRule): public record of cutoff policies (feed + maximum age)
 *             and boundary reports. Computes each case's expected verdict, checks the round and the target's code hash, and
 *             runs the live case itself. No owner, no admin, no fee, no upgrade, holds no funds.
 *   gate      ComvexPriceGate: the reference cutoff guard (readFresh / isFresh). Stateless, no owner.
 */
const DEPLOYED = {
  registry: "0x7305f094e68adf1e82b4d7b7379e40eeec50b415",
  gate: "0x9b738ed6b8a75ea3f31f37837b821a80878c460f",
  /** Block of the registry's deployment transaction. */
  block: 128974433,
  /** Block of the gate's deployment transaction (a later block than the registry's). */
  gateBlock: 128974529,
  registryTx: "0xd0b7e5c769e57dc1386c5b496b1f27afccf8907ba704ac291206b934e5af0f90",
  gateTx: "0xeebb99e14bac6a243bd8f3daca83173db06646f88e01e2e42f31b8ce507c8d91",
};

/**
 * Local tests only: NEXT_PUBLIC_COMVEX_TEST_CONTRACTS='{"registry":"0x…","gate":"0x…","block":1}' at build time points a
 * second build at contracts on an anvil chain. Never set it on Vercel.
 */
function testOverride(): typeof DEPLOYED | null {
  const raw = process.env.NEXT_PUBLIC_COMVEX_TEST_CONTRACTS;
  if (!raw) return null;
  try {
    const v = { ...DEPLOYED, ...(JSON.parse(raw) as Partial<typeof DEPLOYED>) };
    return isAddress(v.registry) && isAddress(v.gate) ? v : null;
  } catch {
    return null;
  }
}

export const CONTRACTS = testOverride() ?? DEPLOYED;
export const registryLive = () => isAddress(CONTRACTS.registry);
export const gateLive = () => isAddress(CONTRACTS.gate);
export const REGISTRY_NAME = "ComvexCutoffRegistry" as const;
export const GATE_NAME = "ComvexPriceGate" as const;

/**
 * Where the reference gate's runtime code is placed with a state override while it is not deployed. Any address without code
 * works; this one spells "c0de" so it is recognisable in a call trace. Nothing is ever deployed here.
 */
export const GATE_OVERRIDE_ADDRESS = "0x000000000000000000000000000000000000c0de" as const;
/** Same idea for a builder's candidate bytecode. */
export const CANDIDATE_OVERRIDE_ADDRESS = "0x000000000000000000000000000000000000ca4d" as const;
