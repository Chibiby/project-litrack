"use client";

import { useContext, useLayoutEffect, useRef } from "react";
import { COUNT_UP_MS } from "@/lib/ui/count-up";
import { playWithCountUp, type IntroStage } from "@/components/ui/count-up";
import { IntroCardContext } from "@/components/ui/intro-card-context";
import { cn } from "@/lib/utils";

/** easeOutCubic, the curve the figures count on, so line and number land together. */
const EASE_OUT_CUBIC = "cubic-bezier(0.33, 1, 0.68, 1)";

/**
 * A progress fill that grows from 0 to `percent` beside the stat count-up
 * (first open after a refresh or sign-in, once on screen). React renders the
 * final width; the layout effect starts it at 0 before the first paint, so
 * reduced motion and later visits show the final width at once.
 */
export function IntroBar({
  percent,
  className,
  stage,
}: {
  percent: number;
  className?: string;
  /** The intro stage it grows in, beside its count. */
  stage?: IntroStage;
}) {
  const fill = useRef<HTMLDivElement>(null);
  const card = useContext(IntroCardContext);

  useLayoutEffect(() => {
    const el = fill.current;
    if (!el || percent <= 0) return;
    let anim: Animation | undefined;
    const grow = () => {
      anim = el.animate([{ width: "0%" }, { width: `${percent}%` }], {
        duration: COUNT_UP_MS,
        easing: EASE_OUT_CUBIC,
      });
      el.style.width = `${percent}%`;
    };
    // Inside a card (`IntroFade`) it grows with the card's count, once the card is in.
    const cancel = card
      ? card.isShown()
        ? null
        : card.whenShown((played) => {
            if (played) grow();
            else el.style.width = `${percent}%`;
          })
      : playWithCountUp(el, grow, stage);
    if (!cancel) return;
    el.style.width = "0%";
    return () => {
      cancel();
      anim?.cancel();
      el.style.width = `${percent}%`;
    };
  }, [percent, stage, card]);

  return <div ref={fill} className={cn("h-full rounded-full", className)} style={{ width: `${percent}%` }} />;
}
