/**
 * Shared by the dashboard intros (IntroFade, useRevealChildren): while a card
 * waits for its turn, its title and the frames of the tiles and buttons in it
 * stay on screen, and only what is inside those frames waits (owner
 * 2026-12-03, "same as Progress chart").
 *
 * A target is hidden either by opacity (a block that fades whole) or, for a
 * framed tile or button whose text and icons sit directly in it, by its text
 * colour, so the frame itself stays. Icons drawn in `currentColor` follow the
 * text colour.
 */

export type IntroTarget = { el: Element; by: "opacity" | "color"; color: string };

/** True when the element draws something of its own: a border, a fill or a shadow. */
export function hasFrame(el: HTMLElement): boolean {
  const s = getComputedStyle(el);
  const fill = s.backgroundColor;
  return (
    parseFloat(s.borderTopWidth) > 0 ||
    s.backgroundImage !== "none" ||
    s.boxShadow !== "none" ||
    !(fill === "transparent" || /rgba\(.*,\s*0\)$/.test(fill))
  );
}

export function opacityTarget(el: Element): IntroTarget {
  return { el, by: "opacity", color: "" };
}

/** A framed box with no child boxes keeps its frame; its text colour waits. */
export function colorTarget(el: HTMLElement): IntroTarget {
  return { el, by: "color", color: getComputedStyle(el).color };
}

/**
 * A framed tile or button: the frame stays, its text waits by colour, and
 * its child elements (labels, icons with a colour of their own) fade.
 */
export function tileTargets(tile: HTMLElement): IntroTarget[] {
  const kids = Array.from(tile.children).filter(
    (el) => (el instanceof HTMLElement || el instanceof SVGElement) && el.getClientRects().length > 0,
  );
  return [colorTarget(tile), ...kids.map(opacityTarget)];
}

/** Holds a target hidden until `reveal`. An animation, so a card's own CSS animation cannot override it. */
export function hideTarget(t: IntroTarget): Animation {
  return t.by === "color"
    ? t.el.animate({ color: ["transparent", "transparent"] }, { duration: 0, fill: "forwards" })
    : t.el.animate({ opacity: [0, 0] }, { duration: 0, fill: "forwards" });
}

/** Plays a target in. Frames stay put, so a colour target only fades; the rest also rise. */
export function revealTarget(
  t: IntroTarget,
  options: KeyframeAnimationOptions,
  rise: number,
): Animation {
  return t.by === "color"
    ? t.el.animate([{ color: "transparent" }, { color: t.color }], options)
    : t.el.animate(
        [
          { opacity: 0, transform: `translateY(${rise}px)` },
          { opacity: 1, transform: "none" },
        ],
        options,
      );
}
