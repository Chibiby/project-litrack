import { createContext } from "react";

/**
 * The card an intro figure sits in (`IntroFade`). A count or a progress line
 * inside a card waits for the card to fade in rather than keeping its own
 * schedule, so it never shows a 0 while the card waits its turn.
 */
export type IntroCard = {
  /** True once the card is on screen for good (at once when it plays no intro). */
  isShown(): boolean;
  /**
   * Runs `run` once the card is on screen: `played` is true after its fade,
   * false when the card skipped its intro (then show the final state at once).
   * Returns a cancel.
   */
  whenShown(run: (played: boolean) => void): () => void;
};

export const IntroCardContext = createContext<IntroCard | null>(null);

export function createIntroCard(
  playing: boolean,
): IntroCard & { show(played?: boolean): void } {
  let shown = !playing;
  let didPlay = false;
  const listeners = new Set<(played: boolean) => void>();
  return {
    isShown: () => shown,
    whenShown(run) {
      if (shown) {
        run(didPlay);
        return () => undefined;
      }
      const once = (played: boolean) => run(played);
      listeners.add(once);
      return () => {
        listeners.delete(once);
      };
    },
    show(played = true) {
      if (shown) return;
      shown = true;
      didPlay = played;
      const due = [...listeners];
      listeners.clear();
      for (const run of due) run(played);
    },
  };
}
