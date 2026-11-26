"use client";

import * as React from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/**
 * A short tooltip on one control, for icon buttons whose name is otherwise
 * only an aria-label. Needs a `TooltipProvider` above it. Wraps the trigger
 * with `asChild`, so it adds no DOM node (a `ButtonGroup` still sees the
 * button as its child).
 *
 * When the control opens a menu or popover, the tooltip stays out of the way:
 * it never shows while the menu is open, and once the control is pressed it
 * stays hidden until the pointer leaves — so rapid clicks, and the focus a
 * closing menu hands back, do not flash it over the menu.
 */
export function Tip({ label, children }: { label: string; children: React.ReactElement }) {
  const [open, setOpen] = React.useState(false);
  const pressed = React.useRef(false);
  const triggerRef = React.useRef<HTMLButtonElement>(null);

  const onOpenChange = (next: boolean) => {
    if (next && (pressed.current || triggerRef.current?.getAttribute("aria-expanded") === "true")) return;
    setOpen(next);
  };

  return (
    <Tooltip open={open} onOpenChange={onOpenChange}>
      <TooltipTrigger
        asChild
        ref={triggerRef}
        onPointerDown={() => {
          pressed.current = true;
          setOpen(false);
        }}
        onPointerLeave={() => {
          pressed.current = false;
        }}
      >
        {children}
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  );
}
