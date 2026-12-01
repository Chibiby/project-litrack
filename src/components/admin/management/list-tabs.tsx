"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { useListNavigate } from "@/components/nav/list-navigation";

/**
 * A tab strip over a server-paginated list. Each tab writes `?tab=` (the first
 * tab clears it) and keeps the search and filters, dropping `page`. Navigation
 * goes through the list's own provider, so the table shows its busy state while
 * the new rows load, and the page keeps its scroll position.
 */
export function ListTabs<T extends string>({
  basePath,
  tabs,
  labels,
  current,
  label,
}: {
  basePath: string;
  /** In order; the first is the default and has no `?tab=`. */
  tabs: readonly T[];
  labels: Record<T, string>;
  current: T;
  /** Names the tab list for screen readers, e.g. "Teacher lists". */
  label: string;
}) {
  const searchParams = useSearchParams();
  const navigate = useListNavigate();
  const go = (tab: T) => {
    const next = new URLSearchParams(searchParams.toString());
    if (tab === tabs[0]) next.delete("tab");
    else next.set("tab", tab);
    next.delete("page");
    const qs = next.toString();
    navigate(qs ? `${basePath}?${qs}` : basePath, { scroll: false });
  };
  return (
    <div
      role="tablist"
      aria-label={label}
      className="flex overflow-x-auto overflow-y-hidden border-b border-border/70 px-1 [scrollbar-width:none] sm:px-2"
    >
      {tabs.map((tab) => (
        <button
          key={tab}
          type="button"
          role="tab"
          aria-selected={current === tab}
          onClick={() => {
            if (current !== tab) go(tab);
          }}
          className={cn(
            "-mb-px flex h-11 shrink-0 items-center rounded-none border-b-2 px-2 text-sm transition-colors sm:px-3",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            current === tab
              ? "border-primary font-medium text-foreground"
              : "border-transparent font-normal text-muted-foreground hover:border-border hover:text-foreground"
          )}
        >
          {labels[tab]}
        </button>
      ))}
    </div>
  );
}

/** One route tab of `ListLinkTabs`. */
export interface ListLinkTab {
  key: string;
  label: string;
  href: string;
  /** A trailing number, only where the tab needs attention (e.g. Pending). */
  count?: number;
}

/**
 * The same tab strip as `ListTabs`, for lists whose tabs are separate routes
 * (the School Head's Teachers pages). Each tab is a link, so the URL, the back
 * button and prefetching work as before; it sits inside the list card like
 * every other list's tabs.
 */
export function ListLinkTabs({
  tabs,
  current,
  label,
}: {
  tabs: readonly ListLinkTab[];
  current: string;
  /** Names the tab list for screen readers, e.g. "Teacher lists". */
  label: string;
}) {
  return (
    <nav
      aria-label={label}
      className="flex overflow-x-auto overflow-y-hidden border-b border-border/70 px-1 [scrollbar-width:none] sm:px-2"
    >
      {tabs.map((tab) => {
        const isActive = tab.key === current;
        return (
          <Link
            key={tab.key}
            href={tab.href}
            prefetch
            scroll={false}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "-mb-px flex h-11 shrink-0 items-center gap-1.5 rounded-none border-b-2 px-2 text-sm transition-colors sm:px-3",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isActive
                ? "border-primary font-medium text-foreground"
                : "border-transparent font-normal text-muted-foreground hover:border-border hover:text-foreground"
            )}
          >
            {tab.label}
            {typeof tab.count === "number" && tab.count > 0 ? (
              <span className="rounded-full bg-primary px-1.5 py-0.5 text-xs font-semibold tabular-nums text-primary-foreground">
                {tab.count}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
