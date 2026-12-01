"use client";

import type { CSSProperties } from "react";
import { toast } from "sonner";
import { failureForRejection, toastFailure } from "@/lib/ui/toast-failure";

/** How long a person has to take an action back (owner decision 2026-12-01). */
export const UNDO_WINDOW_MS = 5000;

let pending = 0;

function blockUnload(event: BeforeUnloadEvent) {
  // A closed tab cannot finish the call, so the browser asks first.
  event.preventDefault();
  event.returnValue = "";
}

function track(delta: 1 | -1) {
  const before = pending;
  pending += delta;
  if (typeof window === "undefined") return;
  if (before === 0 && pending === 1) window.addEventListener("beforeunload", blockUnload);
  if (before > 0 && pending === 0) window.removeEventListener("beforeunload", blockUnload);
}

/** True while at least one action is waiting out its undo window. */
export function hasPendingUndo(): boolean {
  return pending > 0;
}

export type UndoableOptions = {
  /** What is about to happen, e.g. "Removing Jose Reyes…". */
  message: string;
  /** What it means, shown under the message (the old dialog's explanation). */
  description?: string;
  /** Shown after Undo, e.g. "Jose Reyes was kept". Defaults to "Undone". */
  undone?: string;
  /** The real action. Runs once, when the window ends. */
  commit: () => unknown;
  /** Called when the person takes it back. */
  onUndo?: () => void;
};

/**
 * Runs `commit` after a 5-second window in which an Undo toast can cancel it.
 * Nothing reaches the server before the window ends. sonner's own timer is the
 * clock: it pauses while the toast stack is hovered and while the page is
 * hidden, closing on its own commits, and so does closing or swiping it away.
 * The toast lives in the root layout, so it survives in-app navigation.
 */
export function scheduleUndoable({
  message,
  description,
  undone,
  commit,
  onUndo,
}: UndoableOptions): void {
  let settled = false;
  track(1);

  const run = () => {
    if (settled) return;
    settled = true;
    track(-1);
    const report = (err: unknown) => {
      const failure = failureForRejection(err);
      if (failure) toastFailure(failure);
    };
    try {
      const result = commit();
      if (result instanceof Promise) result.catch(report);
    } catch (err) {
      report(err);
    }
  };

  const style = { "--undo-window": `${UNDO_WINDOW_MS}ms` } as CSSProperties;

  toast(
    <div className="w-full min-w-0" style={style}>
      <p className="text-sm font-medium">{message}</p>
      {description ? <p className="mt-0.5 text-xs text-muted-foreground">{description}</p> : null}
      <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
        <div className="undo-countdown h-full w-full rounded-full bg-primary" />
      </div>
    </div>,
    {
      duration: UNDO_WINDOW_MS,
      action: {
        label: "Undo",
        onClick: () => {
          if (settled) return;
          settled = true;
          track(-1);
          onUndo?.();
          toast.success(undone ?? "Undone");
        },
      },
      onAutoClose: run,
      onDismiss: run,
    }
  );
}
