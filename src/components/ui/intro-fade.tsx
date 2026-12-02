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
    const cards = boxes(wrapper);
    const targets = cards.flatMap((card) => {
      const inner = boxes(card);
      if (inner.length > 0) return inner;
      return card.querySelector("[data-intro-fade]") ? [] : [card];
    });
    // No Web Animations (an old browser): show the card as it is.
    if (targets.length === 0 || typeof wrapper.animate !== "function") {
      arm();
      card.show(false);
      return;
    }
    // Hidden by an animation, not an inline style, so a card's own CSS
    // animation cannot override it.
    let hiders = targets.map((el) =>
      el.animate({ opacity: [0, 0] }, { duration: 0, fill: "forwards" }),
    );
    arm();

    const anims: Animation[] = [];
    let shownTimer = 0;
    let cancelHold = () => undefined as void;
    let cancelStart = () => undefined as void;
    const reveal = () => {
      for (const h of hiders) h.cancel();
      hiders = [];
      for (const el of targets) {
        anims.push(
          el.animate(
            [
              { opacity: 0, transform: "translateY(12px)" },
              { opacity: 1, transform: "none" },
            ],
            { duration: CARD_FADE_MS, easing: EASE_OUT, fill: "backwards" },
          ),
        );
      }
      shownTimer = window.setTimeout(() => card.show(true), CARD_FADE_MS);
    };
    // Watch the frame, which stays visible: Chromium never reports an
    // element held at opacity 0 by an animation as intersecting.
    const frame = cards[0] ?? targets[0];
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
