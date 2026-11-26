"use client";

import { useSearchParams } from "next/navigation";
import { SearchX } from "lucide-react";
import { PageNav } from "@/components/ui/pagination";
import { EmptyState } from "@/components/dashboard/empty-state";

/** `basePath` with the current query string and `page` set (page 1 drops it). */
export function useListPageHref(basePath: string): (page: number) => string {
  const searchParams = useSearchParams();
  return (page: number) => {
    const next = new URLSearchParams(searchParams.toString());
    if (page > 1) next.set("page", String(page));
    else next.delete("page");
    const qs = next.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };
}

/**
 * A page number past the last page (an old bookmark, a list that shrank). The
 * list is not empty, so "nothing here yet" would be wrong — say where the rows
 * are and offer the way back.
 */
export function PageOutOfRangeState({
  basePath,
  page,
  totalPages,
  totalCount,
  noun,
}: {
  basePath: string;
  page: number;
  totalPages: number;
  totalCount: number;
  noun: string;
}) {
  const hrefFor = useListPageHref(basePath);
  return (
    <EmptyState
      title={`Page ${page.toLocaleString()} is past the end`}
      description={`There ${totalPages === 1 ? "is 1 page" : `are ${totalPages.toLocaleString()} pages`} of ${noun} (${totalCount.toLocaleString()} in all).`}
      actionHref={hrefFor(1)}
      actionLabel="Go to page 1"
      icon={SearchX}
    />
  );
}

/** Numbered pager for a server-paginated list. Renders inside a `ListNavigationProvider`. */
export function ListPager({
  basePath,
  page,
  pageSize,
  totalPages,
  totalCount,
  noun,
  title,
  part = "full",
}: {
  basePath: string;
  page: number;
  pageSize: number;
  totalPages: number;
  totalCount: number;
  /** Plural, lower case: "accounts", "learners". */
  noun: string;
  /**
   * The list's name (the open tab). Given, the pager becomes the table's
   * header row: the name and the count on the left, the pages on the right
   * (owner decision 2026-11-27).
   */
  title?: string;
  /**
   * Which half to draw when the pager is split (owner decision 2026-11-27):
   * "nav" is the quiet page controls for the toolbar row above the table,
   * "count" is the "Showing 1–20 of …" line under it.
   */
  part?: "full" | "nav" | "count";
}) {
  const hrefFor = useListPageHref(basePath);
  const outOfRange = page > totalPages;
  const firstItem = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const lastItem = Math.min(page * pageSize, totalCount);

  const summary =
    totalCount === 0
      ? `No ${noun}`
      : outOfRange
        ? `${totalCount.toLocaleString()} ${noun} on ${totalPages.toLocaleString()} ${totalPages === 1 ? "page" : "pages"}`
        : `Showing ${firstItem.toLocaleString()}–${lastItem.toLocaleString()} of ${totalCount.toLocaleString()} ${noun}`;
  const nav =
    totalCount > 0 ? (
      <PageNav
        page={page}
        totalPages={totalPages}
        label={`${noun} pages`}
        hrefFor={hrefFor}
        compact={part === "nav"}
      />
    ) : null;

  if (part === "nav") return nav;
  if (part === "count") {
    return (
      <div className="border-t px-3 py-3 sm:px-4">
        <span className="text-xs tabular-nums text-muted-foreground">{summary}</span>
      </div>
    );
  }

  if (title) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 pt-4 sm:px-4">
        <div className="min-w-0">
          <h2 className="text-base font-semibold leading-tight">{title}</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">{summary}</p>
        </div>
        {nav}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t px-3 py-3 sm:px-4">
      <span className="text-xs text-muted-foreground">{summary}</span>
      {nav}
    </div>
  );
}
