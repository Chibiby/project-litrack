import * as React from "react";
import { cn } from "@/lib/utils";
import { GLASS_EDGE, GLASS_FIELD_SHADOW } from "@/components/ui/glass-field";

/**
 * Related buttons joined into one control (the shadcn/ui Button Group): the
 * inner borders merge, the outer corners are rounded like the list search, and one
 * shared shadow sits under the whole group. Children are
 * ordinary `Button`s, or the triggers of menus and popovers.
 */
export function ButtonGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      role="group"
      data-slot="button-group"
      className={cn(
        "flex w-fit shrink-0 items-stretch rounded-lg",
        GLASS_FIELD_SHADOW,
        // A faint outer edge: the glass border is white, so on a white card the
        // top edge would vanish without it.
        GLASS_EDGE,
        // The parts drop their own edge; a focused part keeps its focus ring.
        "[&>*:not(:focus-visible)]:!ring-0",
        "[&>*]:!rounded-none [&>*]:!shadow-none [&>*:focus-visible]:relative [&>*:focus-visible]:z-10",
        // A visible hairline between the parts; the glass edge alone is white on white in light mode.
        "[&>*:not(:first-child)]:-ml-px [&>*:not(:first-child)]:!border-l-foreground/[0.08] dark:[&>*:not(:first-child)]:!border-l-white/10",
        "[&>*:first-child]:!rounded-l-lg [&>*:last-child]:!rounded-r-lg",
        className
      )}
      {...props}
    />
  );
}
