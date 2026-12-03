"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/*
 * Site-wide scroll motion (referensi/recon-ui/MOTION.txt), own code, no animation library: [data-reveal] rises and fades in
 * once in view (.in). Hidden start states apply only under html.motion (set before paint by MOTION_BOOT, removed again if
 * this never runs). With prefers-reduced-motion nothing moves. A hidden tab shows everything at once.
 */
const SEL = "[data-reveal]";

export function Motion() {
  const path = usePathname();

  useEffect(() => {
    (window as unknown as { __cxMotion?: boolean }).__cxMotion = true;
    const root = document.documentElement;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const showAll = () => document.querySelectorAll<HTMLElement>(SEL).forEach((el) => el.classList.add("in"));
    if (reduced) {
      root.classList.remove("motion");
      showAll();
      return;
    }
    if (document.visibilityState !== "hidden") root.classList.add("motion");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          io.unobserve(e.target);
          e.target.classList.add("in");
        }
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.08 },
    );
    const watched = new WeakSet<Element>();
    const observe = (scope: ParentNode) => {
      scope.querySelectorAll<HTMLElement>(SEL).forEach((el) => {
        if (watched.has(el)) return;
        watched.add(el);
        io.observe(el);
      });
    };
    observe(document);
    const mo = new MutationObserver((list) => {
      for (const m of list) m.addedNodes.forEach((n) => n instanceof HTMLElement && observe(n.parentNode ?? n));
    });
    mo.observe(document.body, { childList: true, subtree: true });
    const onHide = () => {
      if (document.visibilityState === "hidden") showAll();
    };
    document.addEventListener("visibilitychange", onHide);
    onHide();
    return () => {
      io.disconnect();
      mo.disconnect();
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [path]);

  return null;
}
