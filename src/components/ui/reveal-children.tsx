"use client";

import * as React from "react";
import { playPageIntro } from "@/components/ui/count-up";

/** One row's rise and fade (slowed on owner request 2026-11-29). */
const REVEAL_MS = 900;
/** Gap between the starts of neighbouring rows. */
const REVEAL_STAGGER_MS = 180;
/** Rows past this many start together, so a long list does not trail on. */
const REVEAL_MAX_STEPS = 6;
const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";

/**
 * Reveals an element's children one after another (a short rise and fade) the
 * first time the page opens after a refresh or sign-in, once the list is on
 * screen. Later visits and reduced motion show the rows at once. The rows are
 * hidden in a layout effect, before the first paint, so nothing flashes.
 */
export function useRevealChildren(ref: React.RefObject<HTMLElement | null>) {
  React.useLayoutEffect(() => {
    const list = ref.current;
    if (!list) return;
    // Skip children hidden at this width (display: none), so the stagger has no gaps.
    const rows = (Array.from(list.children) as HTMLElement[]).filter(
      (row) => row.getClientRects().length > 0
    );
    if (rows.length === 0) return;
    const anims: Animation[] = [];
    const cancel = playPageIntro(list, () => {
      rows.forEach((row, i) => {
        anims.push(
          row.animate(
            [
              { opacity: 0, transform: "translateY(16px)" },
              { opacity: 1, transform: "none" },
            ],
            {
              duration: REVEAL_MS,
              delay: Math.min(i, REVEAL_MAX_STEPS) * REVEAL_STAGGER_MS,
              easing: EASE_OUT,
              fill: "backwards",
            }
          )
        );
        row.style.opacity = "";
      });
    });
    if (!cancel) return;
    for (const row of rows) row.style.opacity = "0";
    return () => {
      cancel();
      for (const a of anims) a.cancel();
      for (const row of rows) row.style.opacity = "";
    };
  }, [ref]);
}

/** A `<div>` whose children reveal one after another; see `useRevealChildren`. */
export function RevealGroup({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  const ref = React.useRef<HTMLDivElement>(null);
  useRevealChildren(ref);
  return (
    <div ref={ref} {...props}>
      {children}
    </div>
  );
}

/** A `<ul>` whose rows reveal one after another; see `useRevealChildren`. */
export function RevealList({ children, ...props }: React.HTMLAttributes<HTMLUListElement>) {
  const ref = React.useRef<HTMLUListElement>(null);
  useRevealChildren(ref);
  return (
    <ul ref={ref} {...props}>
      {children}
    </ul>
  );
}
