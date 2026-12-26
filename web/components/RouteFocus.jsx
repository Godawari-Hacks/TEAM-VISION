"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/** After a move to another page: start at its top, with its title in focus for screen readers. */
export function RouteFocus() {
  const path = usePathname();
  const last = useRef(path);

  useEffect(() => {
    if (last.current === path) return;
    last.current = path;
    window.scrollTo({ top: 0, behavior: "instant" });
    // The link already chose a place on the page, such as the Video tab.
    if (document.querySelector(".page")?.contains(document.activeElement)) return;
    document.querySelector(path === "/" ? ".enter-btn" : ".page h1")?.focus({ preventScroll: true });
  }, [path]);

  return null;
}
