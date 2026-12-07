"use client";

import * as React from "react";
import {
  holdIntros,
  shouldPlayChartIntro,
  whenStartupClear,
} from "@/components/ui/count-up";

const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
const EASE_IN_OUT = "cubic-bezier(0.65, 0, 0.35, 1)";

/** The greeting, big: fades in, holds, then shrinks into its place. */
const GREETING_MS = 2300;
/** How long the big greeting is on screen (fade-in plus hold) before it shrinks: 1 s (owner 2026-11-29). */
const GREETING_BIG_MS = 1000;
/** A gentle fade, slow enough to read as one (400 ms with a sharp ease looked like a pop). */
const GREETING_FADE_MS = 700;
const FADE_EASE = "cubic-bezier(0.33, 0, 0.2, 1)";
/**
 * A beat of empty hero before the greeting starts, so its fade is not lost in
 * the page itself appearing.
 */
const GREETING_DELAY_MS = 350;
/** Each following line's rise. */
const LINE_MS = 1000;
/** When the name starts (from the greeting's start), then each line after it. */
const NAME_AT_MS = GREETING_DELAY_MS + 2100;
const LINE_GAP_MS = 900;
/** The largest the greeting is drawn before it shrinks. */
const GREETING_MAX_SCALE = 3;
/** Sidebar menu rows: each one's fade, and the gap before the next starts. */
const MENU_ROW_MS = 450;
const MENU_ROW_GAP_MS = 60;
/** A beat after the page appears before the first menu row. */
const MENU_LEAD_MS = 150;
/**
 * The sidebar menu's rows (group labels and links), in reading order. The
 * active-row pill and the rail's frame are not rows, so they stay. Rows
 * hidden at this width (the phone drawer, closed) are skipped.
 */
const SIDEBAR_MENU_ROWS = 'nav[aria-label="Primary"] > div > *';

/** Hides the menu rows until the intro has started (`data-greeting-ready`). */
const GREETING_MENU_HIDE = `@media (prefers-reduced-motion: no-preference) {
  html:not([data-greeting-ready]) ${SIDEBAR_MENU_ROWS} {
    opacity: 0;
    animation: greeting-failsafe 0s linear 10s forwards;
  }
}`;

function sidebarMenuRows(): HTMLElement[] {
  return (Array.from(document.querySelectorAll(SIDEBAR_MENU_ROWS)) as HTMLElement[]).filter(
    (el) => el.getClientRects().length > 0,
  );
}

/**
 * The dashboard greeting's intro (owner 2026-11-29), on the first view after
 * a refresh or sign-in: "Good morning" appears large where the name will be,
 * shrinks up into its own place, then the name, the subtitle and any further
 * lines rise in one by one. Every other intro on the page waits for it
 * (`holdIntros`). It waits for the sign-in splash to lift and for every
 * start-up dialog to close (`whenStartupClear`), so it is seen rather than
 * played behind them. Reduced motion and later visits show the greeting at once.
 *
 * The first visible child is the greeting, the second the name, the third the
 * subtitle; children hidden at this width (display: none) are skipped.
 */
export function GreetingIntro({
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  const ref = React.useRef<HTMLDivElement>(null);

  React.useLayoutEffect(() => {
    const group = ref.current;
    // The server draws the greeting already in place, and globals.css keeps it
    // hidden until this attribute is set, so it is not seen before it plays in.
    // Set it only once the lines carry their own inline opacity, or not at all
    // when the intro does not play.
    const markReady = () =>
      document.documentElement.setAttribute("data-greeting-ready", "");
    if (!group || !shouldPlayChartIntro()) {
      markReady();
      return;
    }
    const lines = (Array.from(group.children) as HTMLElement[]).filter(
      (el) => el.getClientRects().length > 0,
    );
    const [greeting, name, ...rest] = lines;
    if (!greeting || !name) {
      markReady();
      return;
    }

    // The sidebar menu plays first (owner 2026-12-07): its rows appear one by
    // one, top to bottom, and the greeting starts as the last row lands.
    const menuRows = sidebarMenuRows();
    const lead =
      menuRows.length > 0
        ? MENU_LEAD_MS + (menuRows.length - 1) * MENU_ROW_GAP_MS + MENU_ROW_MS
        : 0;
    // Hold the rest of the page from now. The cap counts from when the splash
    // and the start-up dialogs are gone, so it only has to cover the greeting.
    const release = holdIntros(lead + NAME_AT_MS + 4 * LINE_GAP_MS + LINE_MS);
    const anims: Animation[] = [];
    const timers: number[] = [];
    for (const el of [...lines, ...menuRows]) el.style.opacity = "0";
    markReady();

    const cancelWait = whenStartupClear(() => {
      menuRows.forEach((row, i) => {
        anims.push(
          row.animate(
            [
              { opacity: 0, transform: "translateX(-10px)" },
              { opacity: 1, transform: "none" },
            ],
            {
              duration: MENU_ROW_MS,
              delay: MENU_LEAD_MS + i * MENU_ROW_GAP_MS,
              easing: EASE_OUT,
              fill: "backwards",
            },
          ),
        );
        row.style.opacity = "";
      });

      // Draw the greeting large in the middle of the screen (owner
      // 2026-12-07): centred on the page's content column, so the sidebar
      // never covers it, and half way down the window. It is as wide as that
      // column allows, then shrinks into its own place.
      const range = document.createRange();
      range.selectNodeContents(greeting);
      const textRect = range.getBoundingClientRect();
      const textWidth = textRect.width || greeting.offsetWidth;
      const textLeft = textRect.width ? textRect.left : greeting.getBoundingClientRect().left;
      const column = (group.parentElement ?? group).getBoundingClientRect();
      const room = column.width * 0.9;
      const scale = Math.max(
        1.1,
        Math.min(GREETING_MAX_SCALE, room / Math.max(1, textWidth)),
      );
      const own = greeting.getBoundingClientRect();
      const dx = column.left + column.width / 2 - (textLeft + textWidth / 2);
      const dy = window.innerHeight / 2 - (own.top + own.height / 2);
      const big = `translate(${dx}px, ${dy}px) scale(${scale})`;

      // Grow and shrink around the text's own centre.
      greeting.style.transformOrigin = `${textLeft - own.left + textWidth / 2}px center`;
      anims.push(
        greeting.animate(
          [
            {
              opacity: 0,
              transform: `translate(${dx}px, ${dy + 12}px) scale(${scale * 0.94})`,
              easing: FADE_EASE,
            },
            {
              opacity: 1,
              transform: big,
              offset: GREETING_FADE_MS / GREETING_MS,
            },
            {
              opacity: 1,
              transform: big,
              offset: GREETING_BIG_MS / GREETING_MS,
              easing: EASE_IN_OUT,
            },
            { opacity: 1, transform: "none" },
          ],
          { duration: GREETING_MS, delay: lead + GREETING_DELAY_MS, fill: "backwards" },
        ),
      );
      greeting.style.opacity = "";

      [name, ...rest].forEach((line, i) => {
        timers.push(
          window.setTimeout(
            () => {
              anims.push(
                line.animate(
                  [
                    { opacity: 0, transform: "translateY(16px)" },
                    { opacity: 1, transform: "none" },
                  ],
                  { duration: LINE_MS, easing: EASE_OUT, fill: "backwards" },
                ),
              );
              line.style.opacity = "";
            },
            lead + NAME_AT_MS + i * LINE_GAP_MS,
          ),
        );
      });

      // The page's stages start once the subtitle is in (`afterIntroHold`).
      timers.push(
        window.setTimeout(release, lead + NAME_AT_MS + LINE_GAP_MS + LINE_MS),
      );
    });

    return () => {
      cancelWait();
      for (const t of timers) window.clearTimeout(t);
      for (const a of anims) a.cancel();
      for (const el of [...lines, ...menuRows]) el.style.opacity = "";
      greeting.style.transformOrigin = "";
      release();
    };
  }, []);

  return (
    <>
      {/* The sidebar menu rows play in with the greeting, so they stay hidden
          until the intro takes over. Drawn only where a greeting is on the
          page: `html:has([data-greeting-intro])` in globals.css did the same,
          but made every layout read on the page restyle the whole document
          (one chart render took seconds). Same 10 s failsafe. */}
      <style>{GREETING_MENU_HIDE}</style>
      {/* Above the dashboard's cards (their grid is z-10): the big greeting
          reaches down over them while it shrinks into place (owner 2026-12-07). */}
      <div
        ref={ref}
        data-greeting-intro=""
        {...props}
        className={["relative z-20", props.className].filter(Boolean).join(" ")}
      >
        {children}
      </div>
    </>
  );
}
