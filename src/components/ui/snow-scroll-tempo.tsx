"use client";

import { useEffect } from "react";

/**
 * Scrolling changes the snow's tempo (owner 2026-12-07): scrolling down slows
 * the fall, scrolling up speeds it, and it eases back to normal once the page
 * stops. Renders nothing.
 *
 * Cost: one passive scroll listener, and a requestAnimationFrame loop that runs
 * only while the tempo is away from normal. It changes the `playbackRate` of
 * the existing `snow-fall` CSS animations, so the flakes stay on the compositor
 * and keep their place; it never restarts or re-styles them. Off under
 * `prefers-reduced-motion`, where the snow is hidden anyway.
 */

/** Slowest and fastest tempo, as a multiple of the normal fall speed. */
const MIN_RATE = 0.25;
const MAX_RATE = 3;
/** How strongly scroll speed (px per frame, smoothed) moves the tempo. */
const SENSITIVITY = 0.05;
/** Share of the gap to the target closed each frame (the ease back, ~0.4s). */
const EASE = 0.12;
/** Skip writes smaller than this, so a settling tempo costs nothing. */
const STEP = 0.03;

function targetRate(velocity: number): number {
  const push = Math.abs(velocity) * SENSITIVITY;
  if (velocity > 0) return Math.max(MIN_RATE, 1 / (1 + push)); // down: slower
  return Math.min(MAX_RATE, 1 + push); // up: faster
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
      rate += (targetRate(velocity) - rate) * EASE;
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
