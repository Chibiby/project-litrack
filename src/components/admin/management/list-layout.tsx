"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { ListSidePanel } from "@/components/admin/management/list-side-panel";

/**
 * The one shape every managed list shares (owner 2026-12-01): a card holding
 * the tabs, then the search + button group with the page nav, then the table
 * and its count, and beside it a "Preview" panel for the picked row. Lists
 * fill the slots; the frame, spacing and 7/3 split live here only, so a small
 * change to the layout lands on every list at once.
 *
 * Wrap it in the list's own `ListNavigationProvider` (the slots read it).
 */
export function ListLayout({
  tabs,
  heading,
  search,
  pager,
  bulk,
  notice,
  children,
  footer,
  preview,
  className,
}: {
  /** The tab strip (`ListTabs` or `ListLinkTabs`), first inside the card. */
  tabs?: ReactNode;
  /** A title for lists without tabs, at the start of the search row. */
  heading?: ReactNode;
  /** Search, filters and the button group. Grows to fill the row. */
  search?: ReactNode;
  /** The page nav, pushed to the row's end. */
  pager?: ReactNode;
  /** A line under the search row: bulk actions or a status caption. */
  bulk?: ReactNode;
  /** A notice above the table (capacity callouts and the like). */
  notice?: ReactNode;
  /** The table, usually inside a `ListBusyRegion`. */
  children: ReactNode;
  /** Under the table: the row count part of the pager. */
  footer?: ReactNode;
  /** The picked row's view. Omit for lists with no preview: the card goes full width. */
  preview?: {
    /** Singular, lower case: "teacher". */
    noun: string;
    /** The picked row's name; null when nothing is picked. */
    title: string | null;
    onClose: () => void;
    content: ReactNode;
  };
  className?: string;
}) {
  const hasSearchRow = heading != null || search != null || pager != null;
  return (
    <div className={cn(preview && "grid gap-4 lg:grid-cols-10 lg:items-start", className)}>
      <section
        className={cn(
          "min-w-0 space-y-3 overflow-hidden rounded-lg border border-border/60 bg-card",
          !footer && "pb-1",
          preview && "lg:col-span-7"
        )}
      >
        {tabs}
        {hasSearchRow ? (
          <div className={cn("flex flex-wrap items-start gap-x-4 gap-y-2 px-3 sm:px-4", tabs ? "pt-2" : "pt-4")}>
            {heading ? <div className="shrink-0 pt-2.5 lg:pt-1.5">{heading}</div> : null}
            {search ? <div className="min-w-0 flex-1 basis-full sm:basis-0">{search}</div> : null}
            {pager ? <div className="ml-auto">{pager}</div> : null}
          </div>
        ) : null}
        {bulk ? <div className="flex flex-wrap items-center gap-2 px-3 sm:px-4">{bulk}</div> : null}
        {notice ? <div className="px-3 sm:px-4">{notice}</div> : null}
        {/*
          Table area floor (owner 2026-12-07): a list holding a few rows keeps
          the height of a default 10-row page, so the card and the footer under
          it stay put instead of collapsing the page. There is no cap: picking
          more rows per page grows the list past it. Keep the table area of
          list-layout-skeleton.tsx at the same floor.
        */}
        <div data-slot="list-body" className="min-h-[32rem]">
          {children}
        </div>
        {footer}
      </section>
      {preview ? (
        <div className="min-w-0 lg:col-span-3 lg:self-stretch">
          <ListSidePanel noun={preview.noun} title={preview.title} onClose={preview.onClose}>
            {preview.title !== null ? preview.content : null}
          </ListSidePanel>
        </div>
      ) : null}
    </div>
  );
}
