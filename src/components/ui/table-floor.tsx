import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The table-area floor every record list shares (owner 2026-12-07): a list
 * holding a few rows, or none, keeps the height of a default 10-row page, so
 * the card and what sits under it stay put instead of collapsing the page.
 * There is no cap: a larger rows-per-page grows the list past it.
 *
 * Wrap the part that swaps between the table and its empty state. Summary
 * and breakdown tables inside small cards do not get one. Server-safe.
 * Skeletons use `TABLE_FLOOR_CLASS` so a short list lands without a jump.
 */
export const TABLE_FLOOR_CLASS = "min-h-[32rem]";

export function TableFloor({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div data-slot="list-body" className={cn(TABLE_FLOOR_CLASS, className)}>
      {children}
    </div>
  );
}
