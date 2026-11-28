"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useRevealChildren } from "@/components/ui/reveal-children";

/** How long the scrollbar stays after the last scroll, in ms. */
const SCROLLBAR_IDLE_MS = 900;

/**
 * A scrolling list whose rows fade in as they come into view and fade out as
 * they leave it, at either edge (`.fade-scroll` in globals.css: a CSS
 * scroll-driven animation, so it costs no JavaScript per frame). The
 * scrollbar shows only while the list is being scrolled.
 *
 * On the first view after a refresh or sign-in the rows also reveal one
 * after another (`useRevealChildren`).
 *
 * Browsers without scroll-driven animations get a plain scrolling list.
 */
export function FadeScrollList({
  className,
  children,
  ...props
}: React.OlHTMLAttributes<HTMLOListElement>) {
  const [scrolling, setScrolling] = React.useState(false);
  const timer = React.useRef<number | undefined>(undefined);
  const list = React.useRef<HTMLOListElement>(null);
  useRevealChildren(list);

  React.useEffect(() => () => window.clearTimeout(timer.current), []);

  const onScroll = React.useCallback(() => {
    setScrolling(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setScrolling(false), SCROLLBAR_IDLE_MS);
  }, []);

  return (
    <ol
      {...props}
      ref={list}
      onScroll={onScroll}
      data-scrolling={scrolling ? "" : undefined}
      className={cn("fade-scroll", className)}
    >
      {children}
    </ol>
  );
}
