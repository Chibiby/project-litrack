"use client";

import { useContext, useLayoutEffect, useRef, useState } from "react";
import { PolarGrid, RadialBar, RadialBarChart } from "recharts";
import { COUNT_UP_MS } from "@/lib/ui/count-up";
import { IntroCardContext } from "@/components/ui/intro-card-context";
import { cn } from "@/lib/utils";

/**
 * The shadcn "Radial Chart - Shape" geometry (ui.shadcn.com/charts/radial),
 * drawn for a 250px box; every radius scales with the real box.
 */
const SHAPE = { box: 250, innerRadius: 65, outerRadius: 95, grid: [86, 74] } as const;

/**
 * A radial progress chart built from shadcn's "Radial Chart - Shape" code
 * (owner 2026-12-03): Recharts `RadialBarChart` with a muted circle grid, a
 * background-coloured disk behind the centre figure, and one bar whose sweep
 * is `percent` of a full turn, from 3 o'clock counter-clockwise as in the
 * example. The centre figure is the caller's (`children`), so it can count up.
 *
 * Inside an `IntroFade` card the bar mounts once the card has faded in and
 * then grows (Recharts' own animation, the count's duration); a card that
 * skipped its intro draws the final sweep at once. `percent` null draws the
 * grid alone (a count with no whole).
 */
export function IntroRing({
  percent,
  barClassName,
  className,
  children,
}: {
  percent: number | null;
  /**
   * The bar's fill, as whole classes aimed at the bar, e.g.
   * `[&_.recharts-radial-bar-sector]:fill-primary` (spelled out so Tailwind sees them).
   */
  barClassName?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(0);
  const card = useContext(IntroCardContext);
  // "wait" until the card is on screen; then "grow" (after its fade) or "show".
  const [phase, setPhase] = useState<"wait" | "grow" | "show">(() =>
    !card || card.isShown() ? "show" : "wait",
  );

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    // The chart is the largest square the box allows, so a box sized by its
    // parent's height (the Progress chart beside a shorter card) still fits.
    const measure = () => setSize(Math.floor(Math.min(el.clientWidth, el.clientHeight || el.clientWidth)));
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (!card || phase !== "wait") return;
    return card.whenShown((played) => setPhase(played ? "grow" : "show"));
  }, [card, phase]);

  const k = size / SHAPE.box;
  const p = percent ?? 0;

  return (
    <div ref={box} className={cn("relative flex w-full items-center justify-center", className)}>
      {size > 0 ? (
        <RadialBarChart
          width={size}
          height={size}
          data={[{ value: 1 }]}
          startAngle={0}
          endAngle={(p / 100) * 360}
          innerRadius={SHAPE.innerRadius * k}
          outerRadius={SHAPE.outerRadius * k}
          margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
          className={cn(
            "[&_.recharts-radial-bar-background-sector]:fill-muted",
            barClassName,
          )}
          aria-hidden
        >
          <PolarGrid
            gridType="circle"
            radialLines={false}
            stroke="none"
            className="first:fill-muted last:fill-background"
            polarRadius={SHAPE.grid.map((r) => r * k)}
          />
          {/* Recharts draws the grid only beside a bar, so a 0% bar still mounts. */}
          {phase !== "wait" ? (
            <RadialBar
              dataKey="value"
              background
              isAnimationActive={phase === "grow" && p > 0}
              animationDuration={COUNT_UP_MS}
              animationEasing="ease-out"
            />
          ) : null}
        </RadialBarChart>
      ) : null}
      {/* Sized to the ring and a size container, so the figure inside can
          scale with it (`cqw` units). */}
      <div
        className="absolute inset-0 m-auto flex flex-col items-center justify-center overflow-hidden [container-type:size]"
        style={size > 0 ? { width: size, height: size } : undefined}
      >
        {children}
      </div>
    </div>
  );
}
