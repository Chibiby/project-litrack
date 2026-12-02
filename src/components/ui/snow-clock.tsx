"use client";

import { useEffect } from "react";

/**
 * How deep the snow on the cards is (owner 2026-12-03: it gathers very
 * slowly). Counts from the first page of this browser session, so the snow
 * keeps its depth across page changes and reloads instead of starting over.
 * Sets two CSS variables on <html> that the `.snow-cap` rules in globals.css
 * read: --snow-dust (a thin dusting, full after 4 minutes) and --snow-drift
 * (the drift, full after 30 minutes). The rules ease each step over 8s, the
 * same as the tick, so the snow rises smoothly. Renders nothing.
 */
const START_KEY = "litrack-snow-start";
const DUST_SECONDS = 4 * 60;
const DRIFT_SECONDS = 30 * 60;
const TICK_MS = 8000;

function sessionStart(): number {
  const now = Date.now();
  try {
    const saved = Number(sessionStorage.getItem(START_KEY));
    if (Number.isFinite(saved) && saved > 0 && saved <= now) return saved;
    sessionStorage.setItem(START_KEY, String(now));
  } catch {
    // Storage blocked (private window): the snow starts over on each page.
  }
  return now;
}

export function SnowClock() {
  useEffect(() => {
    const start = sessionStart();
    const root = document.documentElement;
    const tick = () => {
      const seconds = (Date.now() - start) / 1000;
      root.style.setProperty("--snow-dust", Math.min(1, seconds / DUST_SECONDS).toFixed(3));
      root.style.setProperty("--snow-drift", Math.min(1, seconds / DRIFT_SECONDS).toFixed(4));
    };
    tick();
    const id = window.setInterval(tick, TICK_MS);
    return () => window.clearInterval(id);
  }, []);
  return null;
}
