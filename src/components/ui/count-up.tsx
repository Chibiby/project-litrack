"use client";

import { useContext, useLayoutEffect, useRef } from "react";
import {
  COUNT_UP_MS,
  countUpFrame,
  createCountUpGate,
  createStagger,
  parseCountable,
} from "@/lib/ui/count-up";
import { startupIntroGate } from "@/lib/ui/intro-gate";
import { isPostLoginLoadingCover, isSplashMounted } from "@/lib/post-login-flag";
import { IntroCardContext } from "@/components/ui/intro-card-context";

const gate = createCountUpGate(() => performance.now());
/**
 * Charts load lazily, seconds apart on a slow line, so they get their own gate
 * with a wider window than the stat cards.
 */
const chartGate = createCountUpGate(() => performance.now(), 6000);

/**
 * Whether the charts on this page should play their intro: the first time the
 * page is opened after a refresh or a sign-in, never under reduced motion.
 */
export function shouldPlayChartIntro(): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
    return false;
  return chartGate.shouldCount(window.location.pathname);
}
/** Longest an uncovered figure stays unseen while it waits to count up. */
const MAX_WAIT_MS = 4000;
/** Cards that come on screen within this window are ordered as one batch. */
const BATCH_MS = 50;
type Pending = { el: Element; run: () => void; timer: number };

/**
 * Returns a queue that starts each batch in reading order (top to bottom,
 * then left to right), `stagger` apart. Cards mount and come on screen in no
 * reliable order, so the order is read from where they sit.
 */
function createReadingOrderQueue(stagger: (now: number) => number) {
  let batch: Pending[] = [];
  let batchTimer = 0;
  const flushBatch = () => {
    batchTimer = 0;
    const now = performance.now();
    const ready = batch
      .map((p) => ({ p, r: p.el.getBoundingClientRect() }))
      .sort(
        (a, b) =>
          Math.round(a.r.top / 8) - Math.round(b.r.top / 8) ||
          a.r.left - b.r.left,
      );
    batch = [];
    for (const { p } of ready) p.timer = window.setTimeout(p.run, stagger(now));
  };
  /** Queues `run` for `el` in the next staggered batch. Returns a cancel. */
  return function startInOrder(el: Element, run: () => void): () => void {
    const pending: Pending = { el, run, timer: 0 };
    batch.push(pending);
    if (!batchTimer) batchTimer = window.setTimeout(flushBatch, BATCH_MS);
    return () => {
      batch = batch.filter((p) => p !== pending);
      window.clearTimeout(pending.timer);
    };
  };
}

const startInOrder = createReadingOrderQueue(createStagger());

/** Gap between the cards of one stage fading in (`IntroFade`). */
export const CARD_STAGGER_MS = 140;
/** Queues a card's fade-in, in reading order with the other cards ready with it. */
export const startCardInOrder = createReadingOrderQueue(
  createStagger(CARD_STAGGER_MS),
);

/**
 * The greeting goes first (owner 2026-11-29): while it plays, every other
 * intro on the page (counts, lines, list reveals, charts) waits. `holdIntros`
 * starts the wait and returns its release; a hold always ends, so a dropped
 * greeting cannot freeze the page.
 */
let introHold: Promise<void> | null = null;

/**
 * Longest the sign-in splash can cover the page (its 8 s buildup cap, the
 * reveal and the fade), so nothing waits on a cover that never lifts.
 */
export const COVER_MAX_MS = 11000;

/**
 * A page whose layout mounts no splash: once this long has passed with none
 * mounted, nothing is covering it.
 */
const NO_SPLASH_MS = 400;
/** Set once a wait has found no splash, so later waits in this document skip it. */
let noSplashHere = false;

/**
 * Runs `run` once the post-login splash has lifted, or at once when there is
 * none. Intros that played behind the splash would be over before anyone saw
 * them. Returns a cancel.
 */
export function whenUncovered(run: () => void): () => void {
  if (!isPostLoginLoadingCover() || (noSplashHere && !isSplashMounted())) {
    run();
    return () => undefined;
  }
  const started = performance.now();
  const id = window.setInterval(() => {
    const waited = performance.now() - started;
    const noSplash = waited > NO_SPLASH_MS && !isSplashMounted();
    if (noSplash) noSplashHere = true;
    if (!isPostLoginLoadingCover() || waited > COVER_MAX_MS || noSplash) {
      window.clearInterval(id);
      run();
    }
  }, 100);
  return () => window.clearInterval(id);
}

/** A dialog's close animation, so the intro does not start beneath it. */
const DIALOG_EXIT_MS = 300;

/**
 * Runs `run` once the sign-in splash has lifted and every start-up dialog
 * (`startupIntroGate`) has closed or decided not to open; at once when there
 * is neither. The gate is read a task later, so a dialog that mounts in the
 * same commit as the intro has taken its hold first. Returns a cancel.
 */
export function whenStartupClear(run: () => void): () => void {
  let cancelled = false;
  let timer = 0;
  let cancelGate = () => undefined as void;
  const cancelCover = whenUncovered(() => {
    timer = window.setTimeout(() => {
      if (cancelled) return;
      if (startupIntroGate.isClear()) {
        run();
        return;
      }
      cancelGate = startupIntroGate.whenClear(() => {
        if (!cancelled) timer = window.setTimeout(run, DIALOG_EXIT_MS);
      });
    }, 0);
  });
  return () => {
    cancelled = true;
    window.clearTimeout(timer);
    cancelCover();
    cancelGate();
  };
}

/**
 * Holds every other intro from now until the release. Its `maxMs` cap counts
 * from the moment the start-up dialogs are out of the way, since the greeting
 * itself waits for them.
 */
export function holdIntros(maxMs = 8000): () => void {
  let release = () => undefined as void;
  const hold: Promise<void> = new Promise((resolve) => {
    let timer = 0;
    const cancelWait = whenStartupClear(() => {
      timer = window.setTimeout(resolve, maxMs);
    });
    release = () => {
      cancelWait();
      window.clearTimeout(timer);
      resolve();
    };
  });
  introHold = hold;
  void hold.then(() => {
    if (introHold === hold) introHold = null;
  });
  return release;
}

/**
 * The page's intro stages after the greeting (owner 2026-11-29), each
 * STAGE_GAP_MS after the one before: 1 enrolled learners, 2 the compliance
 * rows, 3 Quick Actions, Needs your attention and everything else.
 */
export type IntroStage = 1 | 2 | 3;
export const STAGE_GAP_MS = 500;

/**
 * Runs `run` once the sign-in splash has lifted, every start-up dialog is
 * out of the way and the greeting's hold has ended (any may be absent), then
 * `stage` × STAGE_GAP_MS later. Without a greeting on the page there is no
 * stage wait. Returns a cancel.
 */
export function afterIntroHold(
  run: () => void,
  stage: IntroStage = 3,
): () => void {
  let cancelled = false;
  let timer = 0;
  const cancelCover = whenStartupClear(() => {
    if (!introHold) {
      run();
      return;
    }
    void introHold.then(() => {
      if (!cancelled) timer = window.setTimeout(run, stage * STAGE_GAP_MS);
    });
  });
  return () => {
    cancelled = true;
    window.clearTimeout(timer);
    cancelCover();
  };
}

/** Call on a fresh sign-in, so every page counts once again. */
export function resetCountUpForSignIn(): void {
  gate.reset();
  chartGate.reset();
}

/**
 * Runs `start` once `el` is on screen (at least half visible). Returns a
 * cancel function.
 */
export function whenOnScreen(
  el: Element,
  start: () => void,
  threshold = 0.5,
): () => void {
  if (typeof IntersectionObserver === "undefined") {
    start();
    return () => undefined;
  }
  const io = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        io.disconnect();
        start();
      }
    },
    { threshold },
  );
  io.observe(el);
  return () => io.disconnect();
}

/**
 * Plays `run` beside the stat counts: only when the page counts (first open
 * after a refresh or sign-in, never under reduced motion), once `el` is on
 * screen, in the same staggered batch as the figures. Returns a cancel, or
 * null when the page does not count (the caller then shows the final state).
 */
export function playWithCountUp(
  el: Element,
  run: () => void,
  stage?: IntroStage,
): (() => void) | null {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
    return null;
  if (!gate.shouldCount(window.location.pathname)) return null;
  let cancelStart = () => undefined as void;
  let cancelHold = () => undefined as void;
  const cancelSeen = whenOnScreen(el, () => {
    cancelHold = afterIntroHold(() => {
      cancelStart = startInOrder(el, run);
    }, stage);
  });
  return () => {
    cancelSeen();
    cancelHold();
    cancelStart();
  };
}

/**
 * Plays `run` once `el` is on screen (`threshold`: the share of it that must
 * show, default half), on the first open of the page after a refresh or sign-in. Uses the charts' wider window, because panels below the
 * stats can stream in seconds later. Returns a cancel, or null when the page
 * does not play its intro.
 */
export function playPageIntro(
  el: Element,
  run: () => void,
  stage?: IntroStage,
  threshold?: number,
): (() => void) | null {
  if (!shouldPlayChartIntro()) return null;
  let cancelHold = () => undefined as void;
  const cancelSeen = whenOnScreen(
    el,
    () => {
      cancelHold = afterIntroHold(run, stage);
    },
    threshold,
  );
  return () => {
    cancelSeen();
    cancelHold();
  };
}

/**
 * A stat figure that counts up from 0 the first time its page is opened after
 * the app loads (so a refresh counts again), as soon as the card is on screen. Cards that become ready together start
 * COUNT_UP_STAGGER_MS apart. React always renders the final value (server and client); when the
 * page should count, a layout effect rewrites the digits before the first
 * paint and steps them on each animation frame. That is a direct DOM write,
 * not state: sixty renders a second per card would be wasted work, and the
 * final value stays what React owns.
 *
 * The visible digits are `aria-hidden` while an sr-only copy always holds the
 * final value, so a screen reader never reads a half-counted number.
 */
export function CountUp({
  value,
  stage,
}: {
  value: number | string;
  /** Which intro stage after the greeting it counts in; see `afterIntroHold`. */
  stage?: IntroStage;
}) {
  const digits = useRef<HTMLSpanElement>(null);
  const card = useContext(IntroCardContext);
  const countable = parseCountable(value);
  const final = countable ? countable.format(countable.target) : String(value);

  useLayoutEffect(() => {
    const el = digits.current;
    const c = parseCountable(value);
    if (!el || !c || c.target === 0) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    // Inside a card (`IntroFade`) the card decides: it counts only while the
    // card is still waiting to fade in, and starts once it has.
    if (card ? card.isShown() : !gate.shouldCount(window.location.pathname))
      return;

    const { target, format } = c;
    const end = format(target);
    let frame = 0;
    let cancelSeen = () => undefined as void;
    let cancelHold = () => undefined as void;
    let cancelStart = () => undefined as void;
    el.textContent = format(0);
    // Unseen while it waits its turn: a resting "0" reads as the real figure.
    if (!card) el.style.opacity = "0";
    const showEnd = () => {
      el.textContent = end;
      el.style.opacity = "";
    };
    let waitTimer = 0;
    const run = () => {
      window.clearTimeout(waitTimer);
      el.style.opacity = "";
      const start = performance.now();
      const tick = (now: number) => {
        const n = countUpFrame(target, now - start, COUNT_UP_MS);
        el.textContent = format(n);
        if (n !== target) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    };
    if (card) {
      cancelStart = card.whenShown((played) => {
        if (played) run();
        else el.textContent = end;
      });
      return () => {
        cancelStart();
        cancelAnimationFrame(frame);
        el.textContent = end;
      };
    }
    cancelSeen = whenOnScreen(el, () => {
      // Nothing covers the page yet the intro is still held up (a slow
      // connection): show the figure rather than keep it waiting.
      const giveUp = () => {
        if (isPostLoginLoadingCover() || document.querySelector('[role="dialog"]')) {
          waitTimer = window.setTimeout(giveUp, MAX_WAIT_MS);
          return;
        }
        cancelHold();
        cancelStart();
        showEnd();
      };
      waitTimer = window.setTimeout(giveUp, MAX_WAIT_MS);
      cancelHold = afterIntroHold(() => {
        cancelStart = startInOrder(el, run);
      }, stage);
    });
    return () => {
      window.clearTimeout(waitTimer);
      cancelSeen();
      cancelHold();
      cancelStart();
      cancelAnimationFrame(frame);
      showEnd();
    };
  }, [value, stage, card]);

  if (!countable) return <>{final}</>;
  return (
    <>
      <span ref={digits} aria-hidden>
        {final}
      </span>
      <span className="sr-only">{final}</span>
    </>
  );
}
