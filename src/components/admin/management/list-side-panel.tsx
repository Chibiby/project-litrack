"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { MousePointerClick } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";

/** Tailwind `lg`: the side panel sits beside the table from here up. */
const DESKTOP_QUERY = "(min-width: 1024px)";

function subscribe(onChange: () => void) {
  if (typeof window.matchMedia !== "function") return () => {};
  const media = window.matchMedia(DESKTOP_QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function isDesktopNow(): boolean {
  return typeof window.matchMedia !== "function" || window.matchMedia(DESKTOP_QUERY).matches;
}

function useIsDesktop(): boolean {
  return useSyncExternalStore(subscribe, isDesktopNow, () => true);
}

/**
 * The record picked in a list, shown beside it. From `lg` up it is a panel
 * that sticks under the 64px top bar and scrolls on its own; below that it
 * opens as a sheet, since a panel under a long table would be out of sight.
 * `children` is the picked record's view, or null when nothing is picked.
 */
export function ListSidePanel({
  noun,
  title,
  onClose,
  children,
}: {
  /** Singular, lower case: "teacher". */
  noun: string;
  /** The picked record's name, for the sheet's accessible title; null when nothing is picked. */
  title: string | null;
  onClose: () => void;
  children: ReactNode;
}) {
  const isDesktop = useIsDesktop();

  if (isDesktop) {
    return (
      <aside
        aria-label={`Selected ${noun}`}
        className="min-w-0 snow-cap rounded-lg border border-border/60 bg-card p-4 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto"
      >
        {/* Names the panel on every list (owner 2026-12-01). */}
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Preview</p>
        {title !== null ? (
          children
        ) : (
          <div className="flex flex-col items-center gap-2 px-2 py-12 text-center text-sm text-muted-foreground">
            <MousePointerClick className="size-6" aria-hidden />
            <p className="font-medium text-foreground">No {noun} selected</p>
            <p>Click a {noun} in the list to see their details here.</p>
          </div>
        )}
      </aside>
    );
  }

  return (
    <Sheet open={title !== null} onOpenChange={(open) => (open ? undefined : onClose())}>
      <SheetContent side="right" aria-describedby={undefined} className="w-full overflow-y-auto sm:max-w-md">
        <SheetTitle className="sr-only">{title ?? noun}</SheetTitle>
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Preview</p>
        <div className="pr-8">{title !== null ? children : null}</div>
      </SheetContent>
    </Sheet>
  );
}
