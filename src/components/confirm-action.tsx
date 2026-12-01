"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { Loader2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { buttonVariants } from "@/components/ui/button";
import { isActionFailure } from "@/lib/errors/client";
import type { ActionFailure } from "@/lib/errors/result";
import { failureForRejection, toastFailure } from "@/lib/ui/toast-failure";
import { scheduleUndoable } from "@/lib/ui/undo-toast";
import { cn } from "@/lib/utils";

type ConfirmActionProps = {
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Visual style of the confirm button. */
  variant?: "default" | "destructive";
  disabled?: boolean;
  /** Controlled open (optional). */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Trigger element (button/link). Required when uncontrolled. */
  trigger?: React.ReactNode;
  /** Resolving to an `ActionFailure` toasts it and keeps the dialog open. */
  onConfirm: () => void | ActionFailure | Promise<void | ActionFailure>;
  /**
   * Deferred commit with a 5-second Undo toast (owner 2026-12-01). Without
   * `confirmFirst` the click (or a controlled `open`) schedules the action
   * straight away and no dialog shows; with it, the dialog asks first. Either
   * way `onConfirm` runs only when the window ends.
   */
  undo?: {
    /** What is about to happen, e.g. "Removing Jose Reyes…". */
    message: string;
    /** Shown after Undo, e.g. "Jose Reyes was kept". */
    undone?: string;
    /** Keep the dialog first (permanent deletes). */
    confirmFirst?: boolean;
  };
};

/**
 * Shared destructive/important action confirmation (Radix AlertDialog).
 * Prefer this over `window.confirm` for in-app flows.
 */
export function ConfirmAction({
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "destructive",
  disabled,
  open,
  onOpenChange,
  trigger,
  onConfirm,
  undo,
}: ConfirmActionProps) {
  const [internalOpen, setInternalOpen] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const isControlled = open !== undefined;
  const resolvedOpen = isControlled ? open : internalOpen;

  const setOpen = (next: boolean) => {
    if (!isControlled) setInternalOpen(next);
    onOpenChange?.(next);
  };

  // True from the click until the deferred action settles or is undone.
  const [waiting, setWaiting] = React.useState(false);
  const immediate = undo !== undefined && !undo.confirmFirst;

  const startUndoWindow = () => {
    if (!undo) return;
    setWaiting(true);
    scheduleUndoable({
      message: undo.message,
      // The dialog's explanation still reaches the person, under the message.
      description: undo.confirmFirst ? undefined : description,
      undone: undo.undone,
      onUndo: () => setWaiting(false),
      commit: async () => {
        try {
          const result = await onConfirm();
          if (isActionFailure(result)) toastFailure(result);
        } catch (err) {
          const failure = failureForRejection(err);
          if (failure) toastFailure(failure);
        } finally {
          setWaiting(false);
        }
      },
    });
  };

  // A controlled caller (row menus, bulk bars) opens it by state: in
  // immediate mode that open is the click, so schedule and report it closed.
  const scheduledForOpen = React.useRef(false);
  const startForOpen = React.useEffectEvent(() => {
    startUndoWindow();
    onOpenChange?.(false);
  });
  React.useEffect(() => {
    if (!immediate || !isControlled) return;
    if (!open) {
      scheduledForOpen.current = false;
      return;
    }
    if (scheduledForOpen.current) return;
    scheduledForOpen.current = true;
    startForOpen();
  }, [immediate, isControlled, open]);

  if (immediate) {
    if (!trigger) return null;
    const blocked = waiting || disabled;
    return (
      <Slot
        aria-disabled={blocked || undefined}
        {...(blocked ? { disabled: true } : {})}
        onClick={(e: React.MouseEvent) => {
          if (blocked || e.defaultPrevented) return;
          startUndoWindow();
        }}
      >
        {trigger}
      </Slot>
    );
  }

  return (
    <AlertDialog open={resolvedOpen} onOpenChange={setOpen}>
      {trigger ? (
        <AlertDialogTrigger asChild disabled={disabled}>
          {trigger}
        </AlertDialogTrigger>
      ) : null}
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction
            className={cn(
              variant === "destructive" &&
                buttonVariants({ variant: "destructive" })
            )}
            disabled={pending}
            aria-busy={pending || undefined}
            onClick={async (e) => {
              e.preventDefault();
              if (undo?.confirmFirst) {
                setOpen(false);
                startUndoWindow();
                return;
              }
              setPending(true);
              try {
                const result = await onConfirm();
                if (isActionFailure(result)) {
                  toastFailure(result);
                  return;
                }
                setOpen(false);
              } catch (err) {
                // A rejected onConfirm is how a failed action asks to stay open
                // for a retry. Nothing escapes: a redirect has already moved the
                // router, a ToastedError has already told the person, and
                // anything else, including a plain Error, is toasted here.
                // Callers that toast first must throw ToastedError.
                const failure = failureForRejection(err);
                if (failure) toastFailure(failure);
              } finally {
                setPending(false);
              }
            }}
          >
            {pending ? (
              <>
                {/* Radix's Action is not our `Button`, so the spinner is
                    explicit here — `buttonVariants()` on it already supplies
                    the gap and svg sizing the Button would have. */}
                <Loader2 className="animate-spin" aria-hidden />
                Working…
              </>
            ) : (
              confirmLabel
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
