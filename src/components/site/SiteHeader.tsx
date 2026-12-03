"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { NAV } from "@/config/nav";
import { MarkGlyph } from "@/components/site/Mark";
import { CaBox } from "@/components/site/CaCopy";
import { NavWallet } from "@/components/wallet/WalletButton";
import { ArrowUpRight, CloseIcon, MenuIcon } from "@/components/site/Icons";

/*
 * The reference's header: logo left, the main links centred, the account actions right, a hairline underneath, blurred
 * when the page scrolls under it. Below 1024 px the links and the contract address move into a menu under the bar.
 */
export function SiteHeader() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [menuPath, setMenuPath] = useState(path);
  if (menuPath !== path) {
    setMenuPath(path);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  const on = (href: string) => path === href || path.startsWith(`${href}/`);

  return (
    <header className="hdr">
      <div className="hdr-row">
        <Link href="/" aria-label="Comvex home" className="hdr-logo">
          <MarkGlyph size={24} />
          Comvex
        </Link>
        <nav className="hdr-nav" aria-label="Main">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={on(n.href) ? "page" : undefined}>
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="hdr-right">
          <div className="hdr-ca" style={{ width: 196 }}>
            <CaBox compact testid="ca-header" />
          </div>
          <NavWallet compact />
          <button type="button" className="hdr-burger" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen((v) => !v)} data-testid="menu-button">
            {open ? <CloseIcon size={16} /> : <MenuIcon size={16} />}
          </button>
        </div>
      </div>
      {open ? (
        <nav id="site-menu" className="hdr-menu" aria-label="Main menu">
          <Link href="/" aria-current={path === "/" ? "page" : undefined}>
            Home <ArrowUpRight size={14} />
          </Link>
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={on(n.href) ? "page" : undefined}>
              {n.label} <ArrowUpRight size={14} />
            </Link>
          ))}
          <div style={{ paddingTop: 12 }}>
            <CaBox testid="ca-menu" />
          </div>
        </nav>
      ) : null}
    </header>
  );
}
