import Link from "next/link";
import { TabScroller } from "@/components/ui/tab-scroller";
import { cn } from "@/lib/utils";

/**
 * Tab bar for a School Head workspace.
 *
 * Each tab is a real route segment, so tabs are `<Link>`s rather than local
 * state: the URL is shareable, the back button works, and Next prefetches each
 * panel independently. There is no `tabs.tsx` under `components/ui` and adding
 * `@radix-ui/react-tabs` is off the table, so this is also the only option that
 * ships no JavaScript.
 *
 * Server component on purpose. Active state arrives as a prop from the page
 * rather than from `usePathname()`, which would force a client boundary — and a
 * workspace `layout.tsx` could not supply it anyway, because a Next layout
 * never receives `searchParams` and so cannot resolve the `?schoolId=` that
 * tells a Super Admin's drill-down apart from a School Head's own school.
 */
export interface TabNavItem {
  key: string;
  label: string;
  href: string;
  /** Rendered as a trailing numeral. Omit where a count carries no meaning. */
  count?: number;
  /** Says what the count is, for screen readers. */
  countLabel?: string;
  /** Draws a non-zero count in the accent colour — for states awaiting action. */
  emphasizeCount?: boolean;
}

export function TabNav({
  items,
  activeKey,
  className,
  label = "Sections",
  inCard = false,
}: {
  items: TabNavItem[];
  activeKey?: string;
  className?: string;
  /**
   * First row of a card: the rule runs the card's full width and the tabs sit
   * in from its edge, like `ListLinkTabs`.
   */
  inCard?: boolean;
  /** Accessible name for the nav landmark. */
  label?: string;
}) {
  if (items.length === 0) return null;

  return (
    <TabScroller
      as="nav"
      aria-label={label}
      className={cn(
        inCard && "border-b border-border/70 px-1 sm:px-2",
        className
      )}
    >
      <ul className={cn("flex min-w-max items-center gap-1", !inCard && "border-b border-border/70")}>
        {items.map((item) => {
          const isActive = item.key === activeKey;
          return (
            <li key={item.key}>
              <Link
                href={item.href}
                prefetch={true}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  // -mb-px lifts the 2px active underline over the ul's 1px rule.
                  "-mb-px flex items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                  isActive
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground hover:border-border hover:text-foreground"
                )}
              >
                {item.label}
                {typeof item.count === "number" ? (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-xs font-semibold tabular-nums",
                      item.emphasizeCount && item.count > 0
                        ? "bg-warning-400 text-warning-950"
                        : "bg-warning-200 text-warning-900 dark:bg-warning-400/70 dark:text-warning-950"
                    )}
                  >
                    {item.count}
                    {item.countLabel ? <span className="sr-only"> {item.countLabel}</span> : null}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </TabScroller>
  );
}
