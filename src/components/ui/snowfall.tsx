"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { getSnowRate, subscribeSnowRate } from "./snow-clock";
import { snowProgram, type SnowFlakeSpec, type SnowScope } from "./snow-program";

/**
 * Falling snow for the app background, drawn over the light rays (owner
 * 2026-12-03): mostly soft white snow dots, with a few six-armed snowflakes
 * mixed in. Each layer is one canvas, drawn by `snow-program.ts` in a worker
 * where the browser allows it. One canvas per layer replaced one CSS-animated
 * element per flake (2026-12-07): 156 compositor layers held the dashboard
 * at 30-50fps.
 *
 * Purely decorative (aria-hidden, no pointer events). Positions come from a
 * fixed-seed generator, so every page shows the same snow. Negative delays
 * start every flake part-way down, so the page opens already snowing.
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

/** Half the snow of before (owner 2026-12-09): 78 flakes, was 156. */
const SNOW_COUNT = 66;
const FLAKE_COUNT = 8;
/**
 * A very few bigger snowflakes (owner 2026-12-07), taken from the dots.
 * They sit "nearest", so they fall fastest.
 */
const MEDIUM_FLAKE_COUNT = 3;
const LARGE_FLAKE_COUNT = 1;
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
    const flake = {
      id,
      left: random() * 100,
      size: t ? t.size[0] + random() * t.size[1] : 1.5 + depth * 3,
      opacity: t ? t.opacity[0] + random() * t.opacity[1] : 0.3 + depth * 0.35,
      fall,
      delay: -random() * fall,
      sway: 12 + random() * 28,
      star,
    };
    // This draw was each flake's own sway period, before the sway merged into
    // the fall (2026-12-07). Still drawn, so every flake keeps its seeded place.
    random();
    return flake;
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
 * their share. The renderer skips them while the canvas is narrower than 768px.
 */
const PHONE_KEEP = 2; // of every 5
const phoneHidden = (id: number) => Math.floor(id / 10) % 5 >= PHONE_KEEP;

const SPECS: Record<"front" | "back", SnowFlakeSpec[]> = {
  front: LAYERS.front.map(toSpec),
  back: LAYERS.back.map(toSpec),
};

function toSpec(f: Flake): SnowFlakeSpec {
  return {
    left: f.left,
    size: f.size,
    opacity: f.opacity,
    fall: f.fall,
    delay: f.delay,
    sway: f.sway,
    star: f.star,
    phoneHidden: phoneHidden(f.id),
  };
}

type Port = { post: (data: Record<string, unknown>) => void; close: () => void };

/** Runs the renderer in a worker when the canvas can move there, else here. */
function startRenderer(canvas: HTMLCanvasElement): Port {
  if (typeof canvas.transferControlToOffscreen === "function" && typeof Worker === "function") {
    try {
      const source = `self.makeCanvas=(w,h)=>new OffscreenCanvas(w,h);(${snowProgram.toString()})(self);`;
      const url = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
      const worker = new Worker(url);
      URL.revokeObjectURL(url);
      const offscreen = canvas.transferControlToOffscreen();
      let first = true;
      return {
        post: (data) => {
          if (first && data.type === "init") {
            first = false;
            worker.postMessage({ ...data, canvas: offscreen }, [offscreen]);
          } else {
            worker.postMessage(data);
          }
        },
        close: () => worker.terminate(),
      };
    } catch {
      // Fall through to the main thread.
    }
  }
  const scope: SnowScope = {
    onmessage: null,
    requestAnimationFrame: (cb) => window.requestAnimationFrame(cb),
    cancelAnimationFrame: (id) => window.cancelAnimationFrame(id),
    makeCanvas: (w, h) => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      return c;
    },
  };
  snowProgram(scope);
  return {
    post: (data) =>
      scope.onmessage?.({ data: data.type === "init" ? { ...data, canvas } : data }),
    close: () => scope.onmessage?.({ data: { type: "stop" } }),
  };
}

const isDark = () => document.documentElement.classList.contains("dark");

export function Snowfall({
  className,
  layer = "back",
}: {
  className?: string;
  /** Which share of the flakes this layer draws: behind the page or over it. */
  layer?: "back" | "front";
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // A fresh canvas per run: a canvas hands its drawing to a worker only once,
    // and React may run this effect twice. Snow is decoration: if the browser
    // refuses any of this, the page simply shows no snow.
    const canvas = document.createElement("canvas");
    canvas.className = "block h-full w-full";
    host.appendChild(canvas);
    const box = () => ({
      width: canvas.clientWidth,
      height: canvas.clientHeight,
      dpr: Math.min(2, window.devicePixelRatio || 1),
    });
    let port: Port;
    try {
      port = startRenderer(canvas);
      port.post({ type: "init", flakes: SPECS[layer], dark: isDark(), ...box() });
      port.post({ type: "rate", rate: getSnowRate() });
    } catch {
      canvas.remove();
      return;
    }

    const resize = new ResizeObserver(() => port.post({ type: "resize", ...box() }));
    resize.observe(canvas);
    const theme = new MutationObserver(() => port.post({ type: "theme", dark: isDark() }));
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    const onVisibility = () =>
      port.post({ type: "visible", visible: document.visibilityState === "visible" });
    document.addEventListener("visibilitychange", onVisibility);
    const unsubscribe = subscribeSnowRate((rate) => port.post({ type: "rate", rate }));

    return () => {
      resize.disconnect();
      theme.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      unsubscribe();
      port.close();
      canvas.remove();
    };
  }, [layer]);

  return (
    <div
      ref={ref}
      aria-hidden
      className={cn("snowfall pointer-events-none absolute inset-0 overflow-hidden", className)}
    />
  );
}
