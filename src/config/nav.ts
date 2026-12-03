import { BRAND } from "@/config/brand";

export const NAV = [
  { href: "/policy", label: "Policy" },
  { href: "/boundary", label: "Boundary" },
  { href: "/feeds", label: "Feeds" },
  { href: "/reports", label: "Reports" },
  { href: "/docs", label: "Docs" },
  { href: "/token", label: BRAND.symbol },
] as const;

/** Every public route, for the sitemap (report pages are listed from the chain at request time). */
export const ROUTES = ["/", "/policy", "/boundary", "/feeds", "/reports", "/docs", "/token"] as const;
