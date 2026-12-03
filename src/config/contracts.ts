import { isAddress } from "@/config/brand";

/*
 * COMVEX's own contracts on Robinhood Chain (chain 4663). Not deployed yet: both addresses are empty until the owner deploys
 * them from /deploy (localhost only) and checks them with `npm run verify-deployment`.
 *   registry  ComvexCutoffRegistry (+ internal library ComvexAgeRule): public record of cutoff policies (feed + maximum age)
 *             and boundary reports. Computes each case's expected verdict, checks the round and the target's code hash, and
 *             runs the live case itself. No owner, no admin, no fee, no upgrade, holds no funds.
 *   gate      ComvexPriceGate: the reference cutoff guard (readFresh / isFresh). Stateless, no owner.
 */
const DEPLOYED = {
  registry: "",
  gate: "",
  /** Block of the registry's deployment transaction (0 until deployed). */
  block: 0,
  registryTx: "",
  gateTx: "",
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
