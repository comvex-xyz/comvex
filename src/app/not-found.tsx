import Link from "next/link";

export default function NotFound() {
  return (
    <div className="frame">
      <section className="sec inner" style={{ minHeight: "60vh", paddingTop: 96, paddingBottom: 96 }}>
        <span className="crumb">404</span>
        <h1 className="page-h1">This page is older than any maximum age.</h1>
        <p className="page-lede">Nothing lives at this address.</p>
        <div style={{ display: "flex", gap: 10, marginTop: 28 }}>
          <Link href="/" className="btn solid">
            Home
          </Link>
          <Link href="/policy" className="btn ghost">
            Write a policy
          </Link>
        </div>
      </section>
    </div>
  );
}
