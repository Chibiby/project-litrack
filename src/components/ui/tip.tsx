"use client";

import * as React from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/**
 * A short tooltip on one control, for icon buttons whose name is otherwise
 * only an aria-label. Needs a `TooltipProvider` above it. Wraps the trigger
 * with `asChild`, so it adds no DOM node (a `ButtonGroup` still sees the
 * button as its child).
 */
export function Tip({ label, children }: { label: string; children: React.ReactElement }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  );
}
