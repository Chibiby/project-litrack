"use client";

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
