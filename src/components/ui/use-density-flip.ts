"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";

const DURATION_MS = 240;
// --ease-standard: fast start, long soft landing.
const EASING = "cubic-bezier(0.2, 0, 0, 1)";

function bodyRows(table: HTMLTableElement): HTMLTableRowElement[] {
  return Array.from(table.querySelectorAll<HTMLTableRowElement>(":scope > tbody > tr"));
}

/**
 * Slides a table's rows to their new places when its row spacing changes
 * (FLIP: First, Last, Invert, Play). The rows take their new height at once
 * and glide there with `transform`, which the GPU composites. Animating
 * height or padding instead would lay the whole table out again on every
 * frame, which is what made the spacing change feel laggy.
 *
 * Positions are recorded after every commit, so on the commit that changes
 * `density` the previous record is where each row stood before. Skipped
 * under reduced motion.
 */
export function useDensityFlip(tableRef: RefObject<HTMLTableElement | null>, density: string) {
  const lastDensity = useRef(density);
  const lastTops = useRef<number[]>([]);

  useLayoutEffect(() => {
    const table = tableRef.current;
    if (!table) return;
    const rows = bodyRows(table);
    const tops = rows.map((row) => row.offsetTop);
    const before = lastTops.current;
    const changed = lastDensity.current !== density;
    lastDensity.current = density;
    lastTops.current = tops;
    if (!changed || before.length === 0) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    rows.forEach((row, i) => {
      const from = before[i];
      if (from === undefined) return;
      const dy = from - tops[i];
      if (Math.abs(dy) < 0.5) return;
      row.animate([{ transform: `translateY(${dy}px)` }, { transform: "translateY(0)" }], {
        duration: DURATION_MS,
        easing: EASING,
      });
    });
  });
}
