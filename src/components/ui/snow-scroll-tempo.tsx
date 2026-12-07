"use client";

import { useEffect } from "react";

/**
 * Scrolling changes the snow's tempo (owner 2026-12-07): scrolling up climbs
 * through the snow, scrolling down leaves it behind, and it eases back to
 * normal once the page stops. Renders nothing.
 *
 * Cost: one passive scroll listener, and a requestAnimationFrame loop that runs
 * only while the tempo is away from normal. It changes the `playbackRate` of
 * the existing `snow-fall` CSS animations, so the flakes stay on the compositor
 * and keep their place; it never restarts or re-styles them. Off under
 * `prefers-reduced-motion`, where the snow is hidden anyway.
 */

/**
 * The snow moves relative to you, as if the page were a camera in a snowstorm
 * (owner 2026-12-07). Scrolling up climbs through the snow: it rushes past,
 * up to 5x. Scrolling down outruns it: the snow falls slower, and on a fast
 * scroll it is left behind and drifts up (a negative rate plays the fall
 * backwards, from where each flake already is).
 */
const MIN_RATE = -0.8;
const MAX_RATE = 5;
/** Tempo change per px-per-frame of scroll speed (smoothed). Climbing reads stronger. */
const UP_SENSITIVITY = 0.16;
const DOWN_SENSITIVITY = 0.07;
/** Share of the gap to the target closed each frame: quick to react, slow to settle, like inertia. */
const EASE_IN = 0.25;
const EASE_OUT = 0.07;
/** Skip writes smaller than this, so a settling tempo costs nothing. */
const STEP = 0.03;

function targetRate(velocity: number): number {
  if (velocity > 0) return Math.max(MIN_RATE, 1 - velocity * DOWN_SENSITIVITY); // down: snow lags
  return Math.min(MAX_RATE, 1 - velocity * UP_SENSITIVITY); // up: snow rushes past
}

export function SnowScrollTempo() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let lastY = window.scrollY;
    let pending = 0; // px scrolled since the last frame
    let velocity = 0; // smoothed px per frame; positive = down
    let rate = 1;
    let applied = 1;
    let frame = 0;
    let animations: Animation[] = [];

    const collect = () => {
      animations = [];
      document.querySelectorAll<HTMLElement>(".snow-fall").forEach((el) => {
        for (const a of el.getAnimations()) animations.push(a);
      });
    };

    const apply = (value: number) => {
      applied = value;
      for (const a of animations) a.updatePlaybackRate(value);
    };

    const tick = () => {
      velocity = velocity * 0.8 + pending * 0.2;
      pending = 0;
      if (Math.abs(velocity) < 0.1) velocity = 0;
      const target = targetRate(velocity);
      // Moving away from normal, or turning around, reacts fast; coming back
      // to normal lingers.
      const away =
        Math.abs(target - 1) > Math.abs(rate - 1) || (target - 1) * (rate - 1) < 0;
      const ease = away ? EASE_IN : EASE_OUT;
      rate += (target - rate) * ease;
      if (velocity === 0 && Math.abs(rate - 1) < STEP) rate = 1;

      if (Math.abs(rate - applied) >= STEP || (rate === 1 && applied !== 1)) apply(rate);

      frame = rate === 1 && velocity === 0 ? 0 : requestAnimationFrame(tick);
    };

    const onScroll = () => {
      const y = window.scrollY;
      pending += y - lastY;
      lastY = y;
      if (!frame) {
        collect(); // the flakes can remount between bursts (navigation)
        frame = requestAnimationFrame(tick);
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
      if (applied !== 1) apply(1);
    };
  }, []);

  return null;
}
