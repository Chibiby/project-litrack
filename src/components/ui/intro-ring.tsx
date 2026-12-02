"use client";

import { useContext, useLayoutEffect, useRef } from "react";
import { COUNT_UP_MS } from "@/lib/ui/count-up";
import { playWithCountUp, type IntroStage } from "@/components/ui/count-up";
import { IntroCardContext } from "@/components/ui/intro-card-context";
import { cn } from "@/lib/utils";

/** easeOutCubic, the curve the figures count on, so arc and number land together. */
const EASE_OUT_CUBIC = "cubic-bezier(0.33, 1, 0.68, 1)";
/**
 * Ring geometry in a 100×100 box, scaled from the shadcn "radial chart,
 * shape" example (outer 110): the bar band runs 80–110, a muted grid ring
 * 74–86 shows as a thin rim inside it, and a background disk fills the rest.
 */
const ARC_RADIUS = 43.2;
const ARC_WIDTH = 13.6;
/** Muted from the inner rim (33.6) out to the edge (50). */
const TRACK_RADIUS = 41.8;
const TRACK_WIDTH = 16.4;
const DISK_RADIUS = 33.6;

/**
 * A radial progress ring in the shadcn "radial chart, shape" look: a thick
 * muted band with a thin rim inside it, a background disk for the centre
 * figure, and a round-ended arc for `percent`, from 12 o'clock clockwise. The arc grows from 0 beside its count, on the same schedule as
 * `IntroBar`; reduced motion and later visits show the final arc at once.
 * `percent` null draws the track alone (a count with no whole).
 */
export function IntroRing({
  percent,
  arcClassName,
  className,
  stage,
}: {
  percent: number | null;
  arcClassName?: string;
  className?: string;
  stage?: IntroStage;
}) {
  const arc = useRef<SVGCircleElement>(null);
  const card = useContext(IntroCardContext);
  const p = percent ?? 0;
  // pathLength 100: a dash offset of 100 - p shows p% of the ring.
  const offset = 100 - p;

  useLayoutEffect(() => {
    const el = arc.current;
    if (!el || p <= 0) return;
    let anim: Animation | undefined;
    const grow = () => {
      anim = el.animate([{ strokeDashoffset: 100 }, { strokeDashoffset: offset }], {
        duration: COUNT_UP_MS,
        easing: EASE_OUT_CUBIC,
      });
      el.style.strokeDashoffset = String(offset);
    };
    const cancel = card
      ? card.isShown()
        ? null
        : card.whenShown((played) => {
            if (played) grow();
            else el.style.strokeDashoffset = String(offset);
          })
      : playWithCountUp(el, grow, stage);
    if (!cancel) return;
    el.style.strokeDashoffset = "100";
    return () => {
      cancel();
      anim?.cancel();
      el.style.strokeDashoffset = String(offset);
    };
  }, [p, offset, stage, card]);

  return (
    <svg viewBox="0 0 100 100" aria-hidden className={cn("-rotate-90", className)}>
      <circle cx="50" cy="50" r={TRACK_RADIUS} fill="none" strokeWidth={TRACK_WIDTH} className="stroke-muted" />
      <circle cx="50" cy="50" r={DISK_RADIUS} className="fill-card" />
      {p > 0 ? (
        <circle
          ref={arc}
          cx="50"
          cy="50"
          r={ARC_RADIUS}
          fill="none"
          strokeWidth={ARC_WIDTH}
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray="100 100"
          style={{ strokeDashoffset: offset }}
          className={arcClassName}
        />
      ) : null}
    </svg>
  );
}
