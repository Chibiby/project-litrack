"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { childRowKeys, useRowReveal } from "@/components/ui/reveal-children";

export interface TableBodyProps extends React.HTMLAttributes<HTMLTableSectionElement> {
  /**
   * Rows appear one after another whenever the set of rows changes (see
   * `useRowReveal`). Turn off for print layouts.
   */
  reveal?: boolean;
}

/**
 * The table's `<tbody>`. A client component only for the row reveal; the
 * rest of the table stays server-renderable.
 */
export const TableBody = React.forwardRef<HTMLTableSectionElement, TableBodyProps>(
  ({ className, reveal = true, children, ...props }, forwardedRef) => {
    const ref = React.useRef<HTMLTableSectionElement>(null);
    React.useImperativeHandle(forwardedRef, () => ref.current as HTMLTableSectionElement);
    useRowReveal(ref, childRowKeys(children), reveal);
    return (
      <tbody ref={ref} className={cn("[&_tr:last-child]:border-0", className)} {...props}>
        {children}
      </tbody>
    );
  }
);
TableBody.displayName = "TableBody";
