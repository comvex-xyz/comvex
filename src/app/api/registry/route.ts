import { allowPublic, tooMany } from "@/lib/guard";
import { getStore } from "@/lib/server/store";
import { readReport, registryView, type RegistryView } from "@/lib/server/registry";
import { bad, fail, ok } from "@/lib/server/respond";

export const dynamic = "force-dynamic";
export const maxDuration = 20;

/*
 * GET /api/registry: ComvexCutoffRegistry's counts, policies and newest 50 reports, read through its own views (15 s cache,
 * one refresh at a time). GET /api/registry?report=<id>: one report with its policy. Before deployment: deployed false.
 */
let cache: { at: number; value: RegistryView } | null = null;
let flying: Promise<RegistryView> | null = null;

export async function GET(request: Request) {
  if (!(await allowPublic(getStore(), request, "registry", 30, 600))) return tooMany();
  const id = new URL(request.url).searchParams.get("report");
  if (id !== null) {
    if (!/^\d{1,9}$/.test(id)) return bad("report must be a number.");
    try {
      const r = await readReport(Number(id));
      return r ? ok(r, 15) : bad("No such report.");
    } catch (e) {
      return fail(e);
    }
  }
  if (!cache || Date.now() - cache.at > 15_000) {
    flying ??= registryView().finally(() => {
      flying = null;
    });
    try {
      cache = { at: Date.now(), value: await flying };
    } catch (e) {
      if (!cache) return fail(e);
    }
  }
  return ok(cache.value, 15);
}
