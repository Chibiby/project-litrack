"use client";

import * as React from "react";
import {
  afterIntroHold,
  shouldPlayChartIntro,
  startCardInOrder,
  whenOnScreen,
  type IntroStage,
} from "@/components/ui/count-up";
import {
  IntroCardContext,
  createIntroCard,
} from "@/components/ui/intro-card-context";
import {
  colorTarget,
  hasFrame,
  hideTarget,
  opacityTarget,
  revealTarget,
  type IntroTarget,
} from "@/components/ui/intro-shapes";

/** One card's fade. Its count starts when this ends. */
export const CARD_FADE_MS = 500;
const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
/** Share of a card on screen before it plays: tall rails start once their top shows. */
const CARD_THRESHOLD = 0.15;

/**
 * A dashboard card's intro (owner 2026-12-02): on the first view after a
 * refresh or sign-in the card's contents stay hidden (the frame shows) until its turn (`stage`, after the
 * start-up dialogs and the greeting), then fades in, in reading order with the
 * other cards of that stage. Any CountUp or IntroBar inside waits for the fade
 * to finish (`IntroCardContext`), so no figure shows a 0 in advance. Later
 * visits and reduced motion show the card at once.
 *
 * The wrapper is `display: contents`, so the card keeps its place in the
 * parent's grid or flex layout. Before hydration globals.css keeps the card
 * hidden (`data-intro-fade` without `data-intro-armed`), so the server's HTML
 * does not flash in first.
 */
export function IntroFade({
  stage = 3,
  children,
}: {
  stage?: IntroStage;
  children: React.ReactNode;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [card] = React.useState(() => createIntroCard(shouldPlayChartIntro()));

  React.useLayoutEffect(() => {
    const wrapper = ref.current;
    if (!wrapper) return;
    const arm = () => wrapper.setAttribute("data-intro-armed", "");
    if (card.isShown()) {
      arm();
      return;
    }
    // The card's frame stays on screen, like a chart card (owner
    // 2026-12-02); its contents wait and fade in. Children hidden at this
    // width (display: none) are skipped.
    // A `display: contents` child has no box of its own, so look through it
    // to the boxes it lays out. A nested IntroFade runs its own fade, so its
    // part is left to it.
    const boxes = (parent: Element): HTMLElement[] =>
      Array.from(parent.children).flatMap((el) => {
        if (!(el instanceof HTMLElement) || el.hasAttribute("data-intro-fade")) {
          return [];
        }
        if (getComputedStyle(el).display === "contents") return boxes(el);
        return el.getClientRects().length > 0 ? [el] : [];
      });
    // Like the Progress chart card (owner 2026-12-03): the card's title and
    // the frames of the tiles inside it stay on screen; only what is inside
    // those frames waits. A block holding a heading is looked through, so
    // the heading stays and its siblings fade; a block with a visible frame
    // (border, fill, shadow) is looked through too, so its frame stays and
    // its contents fade. A plain block is looked through only when something
    // below it stays (a framed tile in a list), and a block whose only boxes
    // are nested IntroFades is left to them. Anything else fades whole.
    const HEADING = "h1, h2, h3";
    // A framed tile or button with only text and icons in it keeps its frame
    // and waits by its text colour.
    const fadeTargets = (el: HTMLElement): IntroTarget[] => {
      if (el.matches(HEADING)) return [];
      const inner = boxes(el);
      if (inner.length === 0) {
        if (el.querySelector("[data-intro-fade]")) return [];
        return [hasFrame(el) ? colorTarget(el) : opacityTarget(el)];
      }
      const below = inner.flatMap(fadeTargets);
      if (el.querySelector(HEADING) || hasFrame(el)) return below;
      const keepsSomething =
        below.length !== inner.length ||
        below.some((t, i) => t.el !== inner[i] || t.by !== "opacity");
      return keepsSomething ? below : [opacityTarget(el)];
    };
    const cards = boxes(wrapper);
    const targets = cards.flatMap((card) => {
      const inner = boxes(card);
      if (inner.length > 0) return inner.flatMap(fadeTargets);
      return card.querySelector("[data-intro-fade]") ? [] : [opacityTarget(card)];
    });
    // No Web Animations (an old browser): show the card as it is.
    if (targets.length === 0 || typeof wrapper.animate !== "function") {
      arm();
      card.show(false);
      return;
    }
    // Hidden by an animation, not an inline style, so a card's own CSS
    // animation cannot override it.
    let hiders = targets.map(hideTarget);
    arm();

    const anims: Animation[] = [];
    let shownTimer = 0;
    let cancelHold = () => undefined as void;
    let cancelStart = () => undefined as void;
    const reveal = () => {
      for (const h of hiders) h.cancel();
      hiders = [];
      for (const t of targets) {
        anims.push(
          revealTarget(t, { duration: CARD_FADE_MS, easing: EASE_OUT, fill: "backwards" }, 12),
        );
      }
      shownTimer = window.setTimeout(() => card.show(true), CARD_FADE_MS);
    };
    // Watch the frame, which stays visible: Chromium never reports an
    // element held at opacity 0 by an animation as intersecting.
    const frame = cards[0] ?? targets[0].el;
    const cancelSeen = whenOnScreen(
      frame,
      () => {
        cancelHold = afterIntroHold(() => {
          cancelStart = startCardInOrder(frame, reveal);
        }, stage);
      },
      CARD_THRESHOLD,
    );
    return () => {
      cancelSeen();
      cancelHold();
      cancelStart();
      window.clearTimeout(shownTimer);
      for (const a of [...anims, ...hiders]) a.cancel();
    };
  }, [card, stage]);

  return (
    <IntroCardContext.Provider value={card}>
      <div ref={ref} data-intro-fade="" className="contents">
        {children}
      </div>
    </IntroCardContext.Provider>
  );
}
