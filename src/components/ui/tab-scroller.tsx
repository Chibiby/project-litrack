"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * A sideways-scrolling row of tabs that shows there is more: the edge with
 * hidden tabs fades out, and the active tab is scrolled into view. A hidden
 * scrollbar alone left the last tabs easy to miss on a phone.
 */
export function TabScroller({
  as: Tag = "div",
  className,
  children,
  ...rest
}: { as?: "div" | "nav" } & React.HTMLAttributes<HTMLElement>) {
  const ref = React.useRef<HTMLElement | null>(null);
  const [edges, setEdges] = React.useState({ start: false, end: false });

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const start = el.scrollLeft > 4;
      const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
      setEdges((prev) => (prev.start === start && prev.end === end ? prev : { start, end }));
    };
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(el);
    return () => {
      el.removeEventListener("scroll", measure);
      observer?.disconnect();
    };
  }, []);

  // Every render: a tab change arrives as new children. Moves this row only,
  // never the page.
  React.useEffect(() => {
    const el = ref.current;
    const active = el?.querySelector<HTMLElement>('[aria-selected="true"], [aria-current="page"]');
    if (!el || !active) return;
    const box = el.getBoundingClientRect();
    const tab = active.getBoundingClientRect();
    if (tab.left < box.left) el.scrollLeft -= box.left - tab.left + 40;
    else if (tab.right > box.right) el.scrollLeft += tab.right - box.right + 40;
  }, [children]);

  const mask =
    edges.start || edges.end
      ? `linear-gradient(to right, ${edges.start ? "transparent" : "#000"}, #000 3rem, #000 calc(100% - 3rem), ${edges.end ? "transparent" : "#000"})`
      : undefined;

  return (
    <Tag
      ref={ref as React.Ref<HTMLDivElement>}
      className={cn("overflow-x-auto overflow-y-hidden [scrollbar-width:none]", className)}
      style={mask ? { maskImage: mask, WebkitMaskImage: mask } : undefined}
      {...rest}
    >
      {children}
    </Tag>
  );
}
