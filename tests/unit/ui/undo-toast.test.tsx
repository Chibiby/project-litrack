// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type CapturedToast = {
  duration?: number;
  action?: { label: string; onClick: (e: { preventDefault(): void }) => void };
  onAutoClose?: () => void;
  onDismiss?: () => void;
};

const calls: CapturedToast[] = [];
const toastFn = vi.fn((_body: unknown, opts: CapturedToast) => {
  calls.push(opts);
  return calls.length;
});
const success = vi.fn();

vi.mock("sonner", () => ({
  toast: Object.assign((body: unknown, opts: CapturedToast) => toastFn(body, opts), {
    success: (...args: unknown[]) => success(...args),
    dismiss: vi.fn(),
  }),
}));

import { UNDO_WINDOW_MS, hasPendingUndo, scheduleUndoable } from "@/lib/ui/undo-toast";

const click = () => ({ preventDefault: vi.fn() });

beforeEach(() => {
  calls.length = 0;
  vi.clearAllMocks();
});

afterEach(() => {
  // Settle anything a test left pending so the next one starts clean.
  for (const c of calls) c.onAutoClose?.();
});

describe("scheduleUndoable", () => {
  it("shows a 5-second toast with an Undo button and runs nothing yet", () => {
    const commit = vi.fn();
    scheduleUndoable({ message: "Removing Jose Reyes…", commit });

    expect(UNDO_WINDOW_MS).toBe(5000);
    expect(calls[0].duration).toBe(5000);
    expect(calls[0].action?.label).toBe("Undo");
    expect(commit).not.toHaveBeenCalled();
    expect(hasPendingUndo()).toBe(true);
  });

  it("commits once when the toast closes on its own", () => {
    const commit = vi.fn();
    scheduleUndoable({ message: "Removing…", commit });
    calls[0].onAutoClose?.();
    calls[0].onAutoClose?.();
    expect(commit).toHaveBeenCalledTimes(1);
    expect(hasPendingUndo()).toBe(false);
  });

  it("commits when the person dismisses the toast (close or swipe)", () => {
    const commit = vi.fn();
    scheduleUndoable({ message: "Removing…", commit });
    calls[0].onDismiss?.();
    calls[0].onAutoClose?.();
    expect(commit).toHaveBeenCalledTimes(1);
  });

  it("Undo cancels the commit, calls onUndo and says what was kept", () => {
    const commit = vi.fn();
    const onUndo = vi.fn();
    scheduleUndoable({ message: "Removing…", undone: "Kept Jose Reyes", commit, onUndo });
    calls[0].action?.onClick(click());
    calls[0].onAutoClose?.();
    calls[0].onDismiss?.();
    expect(commit).not.toHaveBeenCalled();
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(success).toHaveBeenCalledWith("Kept Jose Reyes");
    expect(hasPendingUndo()).toBe(false);
  });

  it("warns before the tab closes only while an action is pending", () => {
    const quiet = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(quiet);
    expect(quiet.defaultPrevented).toBe(false);

    scheduleUndoable({ message: "Removing…", commit: vi.fn() });
    const pending = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(pending);
    expect(pending.defaultPrevented).toBe(true);

    calls[0].onAutoClose?.();
    const after = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(after);
    expect(after.defaultPrevented).toBe(false);
  });

  it("keeps the warning while a second action is still pending", () => {
    scheduleUndoable({ message: "A…", commit: vi.fn() });
    scheduleUndoable({ message: "B…", commit: vi.fn() });
    calls[0].onAutoClose?.();
    expect(hasPendingUndo()).toBe(true);
    calls[1].action?.onClick(click());
    expect(hasPendingUndo()).toBe(false);
  });
});
