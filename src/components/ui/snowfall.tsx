import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

/**
 * Falling snow for the app background, drawn over the light rays (owner
 * 2026-12-03): mostly soft white snow dots, with a few six-armed snowflakes
 * mixed in. Pure CSS (`snow-fall` and `snow-sway` in globals.css), so it
 * costs no JavaScript and animates only `transform` on the compositor.
 *
 * Purely decorative (aria-hidden, no pointer events). Positions come from a
 * fixed-seed generator, so the server render and hydration match. Negative
 * delays start every flake part-way down, so the page opens already snowing.
 * Hidden under `prefers-reduced-motion`.
 */

type Flake = {
  id: number;
  left: number;
  size: number;
  opacity: number;
  fall: number;
  delay: number;
  sway: number;
  swayTime: number;
  star: boolean;
};

/** mulberry32: a tiny seeded PRNG, so every render yields the same snow. */
function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SNOW_COUNT = 140;
const FLAKE_COUNT = 16;

function createSnow(): Flake[] {
  const random = seededRandom(0x5e0f);
  return Array.from({ length: SNOW_COUNT + FLAKE_COUNT }, (_, id) => {
    const star = id >= SNOW_COUNT;
    // Bigger dots sit "nearer": they fall faster.
    const depth = random();
    // Slow and light (owner 2026-12-03): 22-46s to cross the screen.
    const fall = star ? 32 + random() * 14 : 22 + (1 - depth) * 24;
    return {
      id,
      left: random() * 100,
      size: star ? 8 + random() * 5 : 1.5 + depth * 3,
      opacity: star ? 0.45 + random() * 0.2 : 0.3 + depth * 0.35,
      fall,
      delay: -random() * fall,
      sway: 12 + random() * 28,
      swayTime: 5 + random() * 4,
      star,
    };
  });
}

const SNOW = createSnow();

function SnowflakeShape({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="-12 -12 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
    >
      {[0, 60, 120].map((angle) => (
        <g key={angle} transform={`rotate(${angle})`}>
          <path d="M0 -11V11" />
          <path d="M-3 -8 0 -5 3 -8M-3 8 0 5 3 8" />
        </g>
      ))}
    </svg>
  );
}

export function Snowfall({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn("snowfall pointer-events-none absolute inset-0 overflow-hidden", className)}
    >
      {SNOW.map((f) => (
        <span
          key={f.id}
          className="snow-fall absolute -top-6 block"
          style={
            {
              left: `${f.left}%`,
              animationDuration: `${f.fall}s`,
              animationDelay: `${f.delay}s`,
            } as CSSProperties
          }
        >
          <span
            className={cn(
              "snow-sway block text-white",
              f.star ? "snow-star" : "snow-dot rounded-full",
            )}
            style={
              {
                width: f.star ? undefined : `${f.size}px`,
                height: f.star ? undefined : `${f.size}px`,
                "--snow-opacity": f.opacity,
                "--snow-sway": `${f.sway}px`,
                animationDuration: `${f.swayTime}s`,
                animationDelay: `${f.delay % f.swayTime}s`,
              } as CSSProperties
            }
          >
            {f.star ? <SnowflakeShape size={f.size} /> : null}
          </span>
        </span>
      ))}
    </div>
  );
}
