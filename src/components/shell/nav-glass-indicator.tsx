"use client";

import { useLayoutEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { EASE, MOTION_MS } from "@/lib/ui/motion";

/**
 * One glass pill behind the sidebar's active row. It slides up or down
 * to the row you click (ease-in-out) instead of each row painting its own
 * highlight, so the eye follows the move.
 *
 * Render it as a direct child of the positioned nav list. It finds the row
 * marked `data-nav-active="true"` inside that parent and moves itself there by
 * writing `transform` and `height` straight to its own style: no React state,
 * so no extra render per move. The first placement skips the transition, so
 * the pill appears in place on load rather than sliding in from the top.
 * A ResizeObserver keeps it aligned when the rail collapses or reflows.
 */
export function NavGlassIndicator({
  activeKey,
  className,
}: {
  /** Changes whenever the active row changes; triggers a re-measure. */
  activeKey: string | null | undefined;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const placed = useRef(false);

  useLayoutEffect(() => {
    const pill = ref.current;
    const list = pill?.parentElement;
    if (!pill || !list) return;

    const place = (animate: boolean) => {
      const row = list.querySelector<HTMLElement>('[data-nav-active="true"]');
      if (!row) {
        pill.style.opacity = "0";
        return;
      }
      const listTop = list.getBoundingClientRect().top;
      const rowBox = row.getBoundingClientRect();
      pill.style.transition = animate
        ? `transform ${MOTION_MS.slow}ms ${EASE.standard}, height ${MOTION_MS.slow}ms ${EASE.standard}, opacity ${MOTION_MS.base}ms ${EASE.standard}`
        : "none";
      // Width comes from CSS (left-0 right-0): rows span the list, so the pill
      // follows the rail's width animation with no per-frame work.
      pill.style.height = `${rowBox.height}px`;
      pill.style.transform = `translateY(${rowBox.top - listTop}px)`;
      pill.style.opacity = "1";
    };

    // Guarded: some environments (jsdom in tests, very old browsers) lack
    // matchMedia or ResizeObserver; the pill still places, just without them.
    const reduceMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const canObserve = typeof ResizeObserver !== "undefined";

    // The first placement waits for the ResizeObserver's first callback, which
    // runs after layout and before paint: the pill still appears in place on
    // the first frame, but measuring there is free. Measuring here, during
    // hydration, forced a layout of the whole page on every page load.
    const first = !placed.current;
    if (!first || !canObserve) {
      place(placed.current && !reduceMotion);
      placed.current = true;
    }

    // Re-place only when the list's height changes (group labels hiding as
    // the rail collapses, a group reflowing). Width changes need nothing: the
    // pill stretches with CSS. The pill stays visible and snaps in place, so
    // it never blinks while the rail slides. ResizeObserver also fires once
    // right after observe(); after a click that call must not snap the pill
    // mid-slide, so it is skipped unless it is the first placement.
    if (!canObserve) return;
    let lastHeight = first ? -1 : list.offsetHeight;
    const observer = new ResizeObserver(() => {
      // Layout is already clean when the observer runs, so this read is free.
      const height = list.offsetHeight;
      if (height === lastHeight) return;
      lastHeight = height;
      place(false);
      placed.current = true;
    });
    observer.observe(list);
    return () => observer.disconnect();
  }, [activeKey]);

  return (
    <span
      ref={ref}
      aria-hidden
      className={cn(
        "pointer-events-none absolute left-0 right-0 top-0 z-0 rounded-xl opacity-0",
        // A brighter pane of the same glass the rail is made of: a denser
        // white fill, a bright border and a top-edge highlight, so the pill
        // stands out on the frosted rail instead of vanishing into it. Still
        // no accent colour.
        "border border-white/80 bg-glass/60 shadow-indicator backdrop-blur-md",
        "dark:border-white/15 dark:bg-glass/[0.12]",
        className
      )}
    />
  );
}
