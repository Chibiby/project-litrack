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

const SNOW_COUNT = 131;
const FLAKE_COUNT = 16;
/**
 * A very few bigger snowflakes (owner 2026-12-07), taken from the dots so the
 * total stays 156 and the cost the same. They sit "nearest", so they fall fastest.
 */
const MEDIUM_FLAKE_COUNT = 6;
const LARGE_FLAKE_COUNT = 3;
const TOTAL = SNOW_COUNT + FLAKE_COUNT + MEDIUM_FLAKE_COUNT + LARGE_FLAKE_COUNT;

type Tier = "dot" | "small" | "medium" | "large";

function tierOf(id: number): Tier {
  if (id < SNOW_COUNT) return "dot";
  if (id < SNOW_COUNT + FLAKE_COUNT) return "small";
  if (id < TOTAL - LARGE_FLAKE_COUNT) return "medium";
  return "large";
}

/** Fall time (seconds) as min + spread, size (px) as min + spread, opacity as min + spread. */
const STAR_TIERS = {
  small: { fall: [32, 14], size: [8, 5], opacity: [0.45, 0.2] },
  medium: { fall: [24, 6], size: [15, 4], opacity: [0.45, 0.15] },
  large: { fall: [18, 4], size: [22, 6], opacity: [0.4, 0.15] },
} as const;

function createSnow(): Flake[] {
  const random = seededRandom(0x5e0f);
  return Array.from({ length: TOTAL }, (_, id) => {
    const tier = tierOf(id);
    const star = tier !== "dot";
    // Bigger dots sit "nearer": they fall faster.
    const depth = random();
    const t = star ? STAR_TIERS[tier] : null;
    // Slow and light (owner 2026-12-03): 22-46s to cross the screen.
    const fall = t ? t.fall[0] + random() * t.fall[1] : 22 + (1 - depth) * 24;
    return {
      id,
      left: random() * 100,
      size: t ? t.size[0] + random() * t.size[1] : 1.5 + depth * 3,
      opacity: t ? t.opacity[0] + random() * t.opacity[1] : 0.3 + depth * 0.35,
      fall,
      delay: -random() * fall,
      sway: 12 + random() * 28,
      swayTime: 5 + random() * 4,
      star,
    };
  });
}

const SNOW = createSnow();

/**
 * Snow falls on both sides of the page (owner 2026-12-07): 70% of the flakes
 * in front of the cards, 30% behind them, the same flakes and count as before,
 * split. Splitting by the last digit of the id keeps both layers evenly spread. Front flakes
 * also cost less: a frosted card re-blurs only what moves behind it.
 */
const FRONT_SHARE = 7; // of every 10
const LAYERS = {
  front: SNOW.filter((f) => f.id % 10 < FRONT_SHARE),
  back: SNOW.filter((f) => f.id % 10 >= FRONT_SHARE),
} as const;

/**
 * Less snow on phones (owner 2026-12-07): below 768px only 2 of every 5 flakes
 * fall. Picked by the tens digit of the id, so both layers and every tier keep
 * their share. Hidden flakes are display:none, so their animations stop too.
 */
const PHONE_KEEP = 2; // of every 5
const phoneHidden = (id: number) => Math.floor(id / 10) % 5 >= PHONE_KEEP;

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

export function Snowfall({
  className,
  layer = "back",
}: {
  className?: string;
  /** Which share of the flakes this layer draws: behind the page or over it. */
  layer?: "back" | "front";
}) {
  return (
    <div
      aria-hidden
      className={cn("snowfall pointer-events-none absolute inset-0 overflow-hidden", className)}
    >
      {LAYERS[layer].map((f) => (
        <span
          key={f.id}
          className={cn("snow-fall absolute -top-6 block", phoneHidden(f.id) && "max-md:hidden")}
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
