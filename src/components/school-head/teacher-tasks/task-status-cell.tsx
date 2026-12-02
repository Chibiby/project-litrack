"use client";

import * as React from "react";
import { CheckCircle2, CircleAlert, MinusCircle, type LucideIcon } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TASK_STATE_LABELS, type TaskState, type TaskStatus } from "@/lib/teacher-tasks/types";
import { cn } from "@/lib/utils";

const STATE_STYLE: Record<TaskState, { icon: LucideIcon; className: string }> = {
  DONE: {
    icon: CheckCircle2,
    className:
      "border-success-200 bg-success-50 text-success-800 dark:border-success-900 dark:bg-success-950/40 dark:text-success-200",
  },
  PENDING: {
    icon: CircleAlert,
    className:
      "border-warning-300 bg-warning-50 text-warning-900 dark:border-warning-800 dark:bg-warning-950/40 dark:text-warning-200",
  },
  NOT_APPLICABLE: {
    icon: MinusCircle,
    className: "border-border bg-muted/50 text-muted-foreground",
  },
};

/** Icon and word together, so the state never rests on colour alone. */
export function TaskStateBadge({ state, hint = false }: { state: TaskState; hint?: boolean }) {
  const { icon: Icon, className } = STATE_STYLE[state];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold",
        className
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      {/* `hint`: a dotted underline, the usual mark of "hover for more". */}
      <span className={hint ? "underline decoration-current/50 decoration-dotted underline-offset-[3px]" : undefined}>
        {TASK_STATE_LABELS[state]}
      </span>
    </span>
  );
}

/**
 * One task's badge. The sentence that explains it shows in a tooltip on
 * hover or keyboard focus, and on a tap for touch screens (owner 2026-12-02:
 * the line under every badge made the list hard to scan). Screen readers read
 * it with the badge.
 */
export function TaskStatusCell({ status }: { status: TaskStatus }) {
  const [open, setOpen] = React.useState(false);
  return (
    <Tooltip open={open} onOpenChange={setOpen} delayDuration={150}>
      <TooltipTrigger asChild>
        <button
          type="button"
          // Radix closes a tooltip when its trigger is pressed; preventing
          // that default lets a tap (touch has no hover) toggle it instead.
          onPointerDown={(e) => {
            if (e.pointerType !== "mouse") e.preventDefault();
          }}
          onClick={(e) => {
            e.preventDefault();
            setOpen((o) => !o);
          }}
          // The dotted underline and the help cursor say at a glance that the
          // badge has more to show; the ring answers the hover.
          className="inline-flex min-h-8 cursor-help items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 [&>span:first-child]:transition-shadow hover:[&>span:first-child]:ring-2 hover:[&>span:first-child]:ring-current/15 data-[state=delayed-open]:[&>span:first-child]:ring-2 data-[state=delayed-open]:[&>span:first-child]:ring-current/15"
        >
          <TaskStateBadge state={status.state} hint />
          <span className="sr-only">: {status.detail}</span>
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-64" aria-hidden>
        {status.detail}
      </TooltipContent>
    </Tooltip>
  );
}
