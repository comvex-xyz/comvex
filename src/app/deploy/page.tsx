import { headers } from "next/headers";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { DeployPanel } from "@/components/deploy/DeployPanel";

export const metadata: Metadata = { title: "Deploy", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Owner tool, local only: on any public host this route is a 404.
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

export default async function DeployPage() {
  const host = (await headers()).get("host") ?? "";
  if (!LOCAL_HOST.test(host)) notFound();
  return (
    <div className="frame">
      <section className="sec inner" style={{ paddingTop: 56, paddingBottom: 72 }}>
        <span className="crumb">Owner tool · localhost only</span>
        <h1 className="page-h1">Deploy the two contracts</h1>
        <p className="page-lede">Two transactions from your own wallet. No constructor arguments, no owner, no admin.</p>
        <div style={{ marginTop: 28 }}>
          <DeployPanel />
        </div>
      </section>
    </div>
  );
}
