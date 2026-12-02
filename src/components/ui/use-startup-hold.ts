"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";
import { startupIntroGate, type IntroGateHold } from "@/lib/ui/intro-gate";

/**
 * For a dialog that may open by itself when a page loads: while `active`, the
 * page's intro waits for it (`startupIntroGate`). Taken in a layout effect, so
 * it is in place before any intro on the same page reads the gate. Call
 * `showing()` when the dialog opens and `release()` when it closes or decides
 * not to open; unmounting releases it too.
 */
export function useStartupHold(
  active: boolean,
  decideMs?: number,
): RefObject<IntroGateHold | null> {
  const ref = useRef<IntroGateHold | null>(null);
  useLayoutEffect(() => {
    if (!active) return;
    const hold = startupIntroGate.hold(decideMs);
    ref.current = hold;
    return () => {
      hold.release();
      if (ref.current === hold) ref.current = null;
    };
  }, [active, decideMs]);
  return ref;
}
