import Link from "next/link";
import type { ReactNode } from "react";
import { BRAND } from "@/config/brand";

const GROUPS = [
  {
    g: "Kit",
    items: [
      { href: "/policy", t: "1 · Policy" },
      { href: "/boundary", t: "2 · Boundary run" },
      { href: "/reports", t: "3 · Reports" },
      { href: "/feeds", t: "Feed ages" },
    ],
  },
  {
    g: "Reference",
    items: [
      { href: "/docs", t: "Docs" },
      { href: "/token", t: BRAND.symbol },
    ],
  },
];

/*
 * The app pages use the reference's docs language: a sidebar on the left, the content in the middle, an "on this page" column
 * on the right. Below 1180 px the right column goes; below 860 px the sidebar becomes a row of links.
 */
export function DocsShell({ current, crumb, title, lede, toc = [], children }: { current: string; crumb: string; title: string; lede: ReactNode; toc?: { id: string; t: string }[]; children: ReactNode }) {
  return (
    <div className="frame">
      <div className="docs">
        <aside className="docs-side">
          <nav aria-label="Sections">
            {GROUPS.map((g) => (
              <div key={g.g} style={{ display: "contents" }}>
                <span className="grp">{g.g}</span>
                {g.items.map((i) => (
                  <Link key={i.href} href={i.href} aria-current={current === i.href ? "page" : undefined}>
                    {i.t}
                  </Link>
                ))}
              </div>
            ))}
          </nav>
        </aside>
        <div className="docs-main">
          <span className="crumb">{crumb}</span>
          <h1 className="page-h1">{title}</h1>
          <div className="page-lede">{lede}</div>
          {children}
        </div>
        <aside className="docs-toc">
          {toc.length ? (
            <nav aria-label="On this page">
              <span className="label" style={{ fontSize: 11 }}>
                On this page
              </span>
              {toc.map((t) => (
                <a key={t.id} href={`#${t.id}`}>
                  {t.t}
                </a>
              ))}
            </nav>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
