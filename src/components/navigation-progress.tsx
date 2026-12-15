"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

function isPlainLeftClick(event: MouseEvent) {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

/**
 * A thin bar across the top of the window between clicking an internal link
 * and the next page arriving. Driven straight on the DOM, so it never causes
 * a React render of its own.
 */
export default function NavigationProgress() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const barRef = useRef<HTMLDivElement>(null);
  const location = search ? `${pathname}?${search}` : pathname;

  useEffect(() => {
    let safety = 0;

    // Bubble phase: the unsaved-changes guard stops propagation in the capture
    // phase when it holds a click back, so a held click never starts the bar.
    function onClick(event: MouseEvent) {
      if (!isPlainLeftClick(event)) return;
      const link = (event.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;

      const next = new URL(link.href, window.location.href);
      const current = new URL(window.location.href);
      if (next.origin !== current.origin) return;
      if (next.pathname === current.pathname && next.search === current.search) return;

      const bar = barRef.current;
      if (!bar) return;
      bar.dataset.state = "idle";
      void bar.offsetWidth; // restart the animation
      bar.dataset.state = "loading";
      window.clearTimeout(safety);
      safety = window.setTimeout(() => {
        if (bar.dataset.state === "loading") bar.dataset.state = "idle";
      }, 15000);
    }

    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("click", onClick);
      window.clearTimeout(safety);
    };
  }, []);

  useEffect(() => {
    const bar = barRef.current;
    if (!bar || bar.dataset.state !== "loading") return;

    bar.dataset.state = "done";
    const timer = window.setTimeout(() => {
      if (bar.dataset.state === "done") bar.dataset.state = "idle";
    }, 400);
    return () => window.clearTimeout(timer);
  }, [location]);

  return <div ref={barRef} className="nav-progress" data-state="idle" aria-hidden="true" />;
}
