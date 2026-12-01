import { act } from "@testing-library/react";
import type { UndoableOptions } from "@/lib/ui/undo-toast";

/**
 * Stand-in for `@/lib/ui/undo-toast` in component tests (no Toaster is
 * mounted there, so sonner's timer never runs). Use it with:
 *
 *   vi.mock("@/lib/ui/undo-toast", async () => (await import("../helpers/undo-window")).undoToastMock);
 *
 * Scheduled actions wait until the test ends the window or presses Undo.
 */
export const undoScheduled: UndoableOptions[] = [];

export const undoToastMock = {
  UNDO_WINDOW_MS: 5000,
  hasPendingUndo: () => undoScheduled.length > 0,
  scheduleUndoable: (opts: UndoableOptions) => {
    undoScheduled.push(opts);
  },
};

/** The 5 seconds pass: every waiting action commits, in order. */
export async function endUndoWindow(): Promise<void> {
  const due = undoScheduled.splice(0);
  await act(async () => {
    for (const opts of due) await opts.commit();
  });
}

/** The person presses Undo on every waiting action. */
export function pressUndo(): void {
  const due = undoScheduled.splice(0);
  act(() => {
    for (const opts of due) opts.onUndo?.();
  });
}

/** Clear leftovers between tests. */
export function resetUndoWindow(): void {
  undoScheduled.length = 0;
}
