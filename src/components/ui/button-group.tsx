import * as React from "react";
import { cn } from "@/lib/utils";
import { GLASS_FIELD_SHADOW } from "@/components/ui/glass-field";

/**
 * Related buttons joined into one control (the shadcn/ui Button Group): the
 * inner borders merge, the ends are round like the header search, and one
 * shared shadow sits under the whole group. Children are
 * ordinary `Button`s, or the triggers of menus and popovers.
 */
export function ButtonGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      role="group"
      data-slot="button-group"
      className={cn(
        "flex w-fit shrink-0 items-stretch rounded-full",
        GLASS_FIELD_SHADOW,
        "[&>*]:!rounded-none [&>*]:!shadow-none [&>*:focus-visible]:relative [&>*:focus-visible]:z-10",
        // A visible hairline between the parts; the glass edge alone is white on white in light mode.
        "[&>*:not(:first-child)]:-ml-px [&>*:not(:first-child)]:!border-l-foreground/20 dark:[&>*:not(:first-child)]:!border-l-white/15",
        "[&>*:first-child]:!rounded-l-full [&>*:last-child]:!rounded-r-full",
        className
      )}
      {...props}
    />
  );
}
