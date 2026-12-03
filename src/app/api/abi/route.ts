import { CHAIN } from "@/config/brand";
import { CONTRACTS, gateLive, registryLive } from "@/config/contracts";
import { allowPublic, tooMany } from "@/lib/guard";
import { getStore } from "@/lib/server/store";
import { ok } from "@/lib/server/respond";
import artifacts from "@/lib/contracts/artifacts.json";

export const dynamic = "force-dynamic";

/* GET /api/abi: the ABIs and addresses of ComvexCutoffRegistry and ComvexPriceGate (the build verify-deployment checks). */
export async function GET(request: Request) {
  if (!(await allowPublic(getStore(), request, "abi", 20, 400))) return tooMany();
  return ok(
    {
      chainId: CHAIN.id,
      contracts: {
        ComvexCutoffRegistry: { address: registryLive() ? CONTRACTS.registry : null, abi: artifacts.contracts.ComvexCutoffRegistry.abi },
        ComvexPriceGate: { address: gateLive() ? CONTRACTS.gate : null, abi: artifacts.contracts.ComvexPriceGate.abi },
      },
    },
    60,
  );
}
