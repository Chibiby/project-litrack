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
 * refresh or sign-in only the card's frame shows (owner 2026-12-07: no title,
 * tiles or group boxes either) until its turn (`stage`, after the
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
    // Owner 2026-12-07: until its turn a dashboard card shows only its own
    // frame; its title, buttons, figures, tiles and the boxes grouping them
    // all wait and fade in. A box holding a nested IntroFade (a tile or a row
    // with a turn of its own) is looked through when it has no frame of its
    // own, so the nested one keeps its turn; a framed group box fades whole,
    // and the nested ones inside it still wait for theirs (opacity multiplies).
    // A nested IntroFade is itself a tile inside a card, so it fades whole,
    // frame included.
    const nested = wrapper.parentElement?.closest("[data-intro-fade]") != null;
    const fadeTargets = (el: HTMLElement): IntroTarget[] => {
      if (el.querySelector("[data-intro-fade]") && !hasFrame(el)) {
        return boxes(el).flatMap(fadeTargets);
      }
      return [opacityTarget(el)];
    };
    const cards = boxes(wrapper);
    const targets = nested
      ? cards.map(opacityTarget)
      : cards.flatMap((card) => {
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
    // A nested tile is hidden whole, so it watches the card around it.
    const host = nested ? wrapper.parentElement?.closest("section") : null;
    const frame = host ?? cards[0] ?? targets[0].el;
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
