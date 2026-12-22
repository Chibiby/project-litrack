import { useSyncExternalStore } from "react";

/**
 * Test Lab's "Record with Clarity" switch. Kept in sessionStorage: off by
 * default, for this tab only, and gone when the tab closes. It is a
 * convenience, not a permission. The server decides whether a session is a
 * demo one before anything reads this.
 */
const KEY = "litrack-test-lab-clarity";
const CHANGED = "litrack:test-lab-clarity";

function read(): boolean {
  try {
    return window.sessionStorage.getItem(KEY) === "on";
  } catch {
    return false;
  }
}

export function setTestLabClarity(on: boolean): void {
  try {
    if (on) window.sessionStorage.setItem(KEY, "on");
    else window.sessionStorage.removeItem(KEY);
  } catch {
    // Storage blocked: the switch stays off.
  }
  window.dispatchEvent(new Event(CHANGED));
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(CHANGED, onChange);
  return () => window.removeEventListener(CHANGED, onChange);
}

export function useTestLabClarity(): boolean {
  return useSyncExternalStore(subscribe, read, () => false);
}
