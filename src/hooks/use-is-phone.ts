"use client";

import { useSyncExternalStore } from "react";

/** Whether the screen matches a media query; false on the server. */
function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia?.(query);
      list?.addEventListener("change", onChange);
      return () => list?.removeEventListener("change", onChange);
    },
    () => window.matchMedia?.(query).matches ?? false,
    () => false
  );
}

/** Whether the screen is phone-sized (below `sm`). */
export function useIsPhone(): boolean {
  return useMedia("(max-width: 639px)");
}

/** Whether the screen is phone- or tablet-sized (below `xl`), where wide lists stack. */
export function useIsCompact(): boolean {
  return useMedia("(max-width: 1279px)");
}
