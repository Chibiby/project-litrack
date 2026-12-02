"use client";

import * as React from "react";
import { playPageIntro, whenUncovered, type IntroStage } from "@/components/ui/count-up";
import {
  colorTarget,
  hasFrame,
  hideTarget,
  opacityTarget,
  revealTarget,
  type IntroTarget,
} from "@/components/ui/intro-shapes";

/** One row's rise and fade (slowed on owner request 2026-11-29). */
const REVEAL_MS = 900;
/** Gap between the starts of neighbouring rows. */
const REVEAL_STAGGER_MS = 180;
/** Rows past this many start together, so a long list does not trail on. */
const REVEAL_MAX_STEPS = 6;
const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
/**
 * Share of the list on screen before it reveals: a tall list starts as soon as
 * its first rows show, not once half of it has scrolled in.
 */
const REVEAL_THRESHOLD = 0.1;

/**
 * Reveals an element's children one after another (a short rise and fade) the
 * first time the page opens after a refresh or sign-in, once the list is on
 * screen. Later visits and reduced motion show the rows at once. The rows are
 * hidden in a layout effect, before the first paint, so nothing flashes.
 */
export function useRevealChildren(
  ref: React.RefObject<HTMLElement | null>,
  stage: IntroStage = 3,
) {
  React.useLayoutEffect(() => {
    const list = ref.current;
    if (!list) return;
    // Skip children hidden at this width (display: none), so the stagger has no gaps.
    const rows = (Array.from(list.children) as HTMLElement[]).filter(
      (row) => row.getClientRects().length > 0,
    );
    if (rows.length === 0) return;
    // A row that is a framed tile (itself, or the one link or button it
    // holds) keeps its frame on screen while it waits, like the Progress
    // chart rows (owner 2026-12-03); only its text, icons and inner blocks
    // fade in. Any other row fades in whole.
    const rowTargets: IntroTarget[][] = rows.map((row) => {
      const kids = Array.from(row.children).filter(
        (el): el is HTMLElement => el instanceof HTMLElement && el.getClientRects().length > 0,
      );
      const tile = hasFrame(row) ? row : kids.length === 1 && hasFrame(kids[0]) ? kids[0] : null;
      if (!tile) return [opacityTarget(row)];
      const inner = Array.from(tile.children).filter(
        (el): el is HTMLElement => el instanceof HTMLElement && el.getClientRects().length > 0,
      );
      return [colorTarget(tile), ...inner.map(opacityTarget)];
    });
    const anims: Animation[] = [];
    let hiders: Animation[] = [];
    const cancel = playPageIntro(
      list,
      () => {
        for (const h of hiders) h.cancel();
        hiders = [];
        rowTargets.forEach((targets, i) => {
          for (const t of targets) {
            anims.push(
              revealTarget(
                t,
                {
                  duration: REVEAL_MS,
                  delay: Math.min(i, REVEAL_MAX_STEPS) * REVEAL_STAGGER_MS,
                  easing: EASE_OUT,
                  fill: "backwards",
                },
                16,
              ),
            );
          }
        });
      },
      stage,
      REVEAL_THRESHOLD,
    );
    if (!cancel) return;
    // Hide the rows with an animation, not an inline style: a list's own CSS
    // animation (FadeScrollList's scroll fade) would override inline opacity.
    hiders = rowTargets.flat().map(hideTarget);
    return () => {
      cancel();
      for (const a of [...anims, ...hiders]) a.cancel();
    };
  }, [ref, stage]);
}

/** One table or list row's fade and rise (owner request 2026-12-02, slowed the same day). */
const ROW_REVEAL_MS = 300;
/** Gap between the starts of neighbouring rows. */
const ROW_REVEAL_STEP_MS = 60;
/** The last row starts by this delay, so a 100-row page does not trail on. */
const ROW_REVEAL_MAX_DELAY_MS = 1200;
const ROW_KEYFRAMES: Keyframe[] = [
  { opacity: 0, transform: "translateY(6px)" },
  { opacity: 1, transform: "none" },
];
const KEY_SEPARATOR = "\u0000";

/** Start delay of the row at `index`; rows past the cap start together. */
export function rowRevealDelay(index: number): number {
  return Math.min(index * ROW_REVEAL_STEP_MS, ROW_REVEAL_MAX_DELAY_MS);
}

/** The React keys of a list's rows, in order; an unkeyed row stands by its place. */
export function childRowKeys(children: React.ReactNode): string[] {
  return React.Children.toArray(children).map((child, i) =>
    React.isValidElement(child) && child.key !== null ? String(child.key) : `#${i}`,
  );
}

export type RowRevealPlan = "all" | "none" | ReadonlySet<string>;

/**
 * Which rows to reveal when a list's rows go from `before` to `after`.
 * A new page, tab, sort or filter replays every row. A row or two coming or
 * going on the same URL is a save (an approve, an archive, a new record), so
 * only the new rows reveal and the rest of the list stays put.
 */
export function planRowReveal(
  before: readonly string[] | null,
  after: readonly string[],
  urlChanged: boolean,
): RowRevealPlan {
  if (after.length === 0) return "none";
  if (before === null) return "all";
  const beforeSet = new Set(before);
  const afterSet = new Set(after);
  const retained = after.filter((key) => beforeSet.has(key));
  if (retained.length === 0 || urlChanged) return "all";
  const retainedBefore = before.filter((key) => afterSet.has(key));
  if (retainedBefore.join(KEY_SEPARATOR) !== retained.join(KEY_SEPARATOR)) return "all";
  const added = after.filter((key) => !beforeSet.has(key));
  const removed = before.length - retainedBefore.length;
  if (added.length === 0) return removed > 2 ? "all" : "none";
  if (added.length <= 2 && removed <= 2) return new Set(added);
  return "all";
}

/**
 * Reveals the rows of a table body or list one after another whenever its set
 * of rows changes: first load, another page, tab, sort, filter or page size
 * (see `planRowReveal`). The rows start hidden in a layout effect, before the
 * paint, and only fade and move (no layout change), so each keeps its height.
 * Reduced motion, and rows hidden at this width, show at once.
 */
export function useRowReveal(
  ref: React.RefObject<HTMLElement | null>,
  keys: readonly string[],
  enabled = true,
) {
  const signature = keys.join(KEY_SEPARATOR);
  const seen = React.useRef<{ keys: readonly string[]; search: string } | null>(null);

  React.useLayoutEffect(() => {
    const after = signature ? signature.split(KEY_SEPARATOR) : [];
    const before = seen.current;
    const search = window.location.search;
    seen.current = { keys: after, search };
    if (!enabled) return;
    const plan = planRowReveal(before?.keys ?? null, after, before !== null && before.search !== search);
    if (plan === "none") return;
    const body = ref.current;
    if (!body) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    const children = Array.from(body.children) as HTMLElement[];
    let rows: HTMLElement[];
    if (plan === "all") rows = children;
    // Rows that do not map one-to-one onto keys: leave a small save unanimated.
    else if (children.length !== after.length) rows = [];
    else rows = children.filter((_, i) => plan.has(after[i]));
    rows = rows.filter((row) => typeof row.animate === "function" && row.getClientRects().length > 0);
    if (rows.length === 0) return;

    const anims: Animation[] = [];
    let hiders: Animation[] = [];
    let done = false;
    let started = false;
    const cancelCover = whenUncovered(() => {
      started = true;
      for (const h of hiders) h.cancel();
      hiders = [];
      rows.forEach((row, i) => {
        anims.push(
          row.animate(ROW_KEYFRAMES, {
            duration: ROW_REVEAL_MS,
            delay: rowRevealDelay(i),
            easing: EASE_OUT,
            fill: "backwards",
          }),
        );
      });
      const last = anims[anims.length - 1];
      if (last) last.onfinish = () => {
        done = true;
      };
    });
    // Behind the sign-in splash: hold the rows hidden until it lifts.
    if (!started) {
      hiders = rows.map((row) => row.animate({ opacity: [0, 0] }, { duration: 0, fill: "forwards" }));
    }
    return () => {
      cancelCover();
      for (const a of [...anims, ...hiders]) a.cancel();
      // A reveal cut short (Strict Mode's second run, a quick page change) is
      // planned again against the rows before it, so it still plays.
      if (!done) seen.current = before;
    };
  }, [ref, signature, enabled]);
}

/** A `<ul>` whose rows reveal one after another; see `useRevealChildren`. */
export function RevealList({
  children,
  ...props
}: React.HTMLAttributes<HTMLUListElement>) {
  const ref = React.useRef<HTMLUListElement>(null);
  useRevealChildren(ref);
  return (
    <ul ref={ref} {...props}>
      {children}
    </ul>
  );
}
