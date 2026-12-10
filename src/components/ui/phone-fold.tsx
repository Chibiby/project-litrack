"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A card body that starts folded on a phone, so the list under the cards is
 * reachable without a long scroll. From `sm` up it is always open.
 */
export function PhoneFold({
  heading,
  label,
  className,
  children,
}: {
  heading: React.ReactNode;
  /** Names the card in the toggle's accessible label. */
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  const id = React.useId();
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        {heading}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          aria-label={`${open ? "Hide" : "Show"} ${label}`}
          onClick={() => setOpen((o) => !o)}
          className="-my-2 -mr-2 flex size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:hidden"
        >
          <ChevronDown aria-hidden className={cn("size-4 transition-transform", open && "rotate-180")} />
        </button>
      </div>
      <div id={id} className={cn(className, !open && "max-sm:hidden")}>
        {children}
      </div>
    </>
  );
}
