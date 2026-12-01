import { PrefetchLink } from "@/components/nav/prefetch-link";
import { Surface } from "@/components/ui/surface";
import { cn } from "@/lib/utils";
import { FadeScrollList } from "@/components/dashboard/admin/fade-scroll-list";
import {
  ArrowRightLeft,
  ChevronRight,
  CircleCheck,
  ClipboardCheck,
  FileBarChart,
  Megaphone,
  Users,
  Zap,
} from "lucide-react";
import type { AttentionItem } from "@/lib/dashboard/school-head-overview";

/**
 * Visually `UpcomingTasksPanel` / `QuickActionsPanel`
 * (`src/components/dashboard/teacher/tasks-panel.tsx`), but typed on
 * `AttentionItem` rather than `DashboardTask` — the head's list is state
 * ("3 waiting on you"), not the teacher's program cadence ("due Friday"). Same
 * visual shape, different type, different copy; a new file per
 * `docs/school-head-ui-rework.md` section 3.6.
 */

const BADGE: Record<AttentionItem["tone"], string> = {
  amber: "bg-warning-100 text-warning-800 dark:bg-warning-900/30 dark:text-warning-200",
  primary: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-200",
  muted: "bg-muted text-muted-foreground",
};

export function SchoolAttentionPanel({
  items,
  iconClassName = "text-aral-strong",
  className,
  fillColumn = false,
}: {
  items: AttentionItem[];
  /** The header icon's colour. */
  iconClassName?: string;
  /** Extra classes for the panel, e.g. to let it fill a column. */
  className?: string;
  /**
   * Desktop (xl): the panel grows to the bottom of the dashboard column and the
   * list scrolls inside that height. Give the panel `xl:flex-1` too.
   */
  fillColumn?: boolean;
}) {
  return (
    <Surface as="section" className={cn("flex flex-col rounded-lg", className)}>
      <div className="flex items-center gap-3 px-4 pt-4 sm:px-5">
        <span
          aria-hidden
          className={cn("flex size-10 shrink-0 items-center justify-center rounded-md icon-glass", iconClassName)}
        >
          <ClipboardCheck className="size-5" />
        </span>
        <h2 className="flex-1 whitespace-nowrap text-base font-semibold tracking-tight text-foreground">
          Needs your attention
        </h2>
      </div>

      {/* Scrolls inside the card once the list is long (owner 2026-12-01),
          same as the tutor list; focusable so keyboard users can scroll it. */}
      <FadeScrollList
        aria-label="Needs your attention"
        tabIndex={0}
        className={cn(
          "mx-2 mb-2 mt-2 max-h-[23rem] overflow-y-auto overscroll-contain rounded-lg px-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:mx-3 sm:px-2",
          fillColumn && "xl:max-h-none xl:min-h-[12rem] xl:flex-1 xl:basis-0"
        )}
      >
        {items.map((item) => {
          const row = (
            <>
              {item.done ? (
                <CircleCheck aria-hidden className="size-5 shrink-0 text-success-strong" />
              ) : (
                <span
                  aria-hidden
                  className="size-5 shrink-0 rounded-full border-2 border-muted-foreground/40"
                />
              )}
              <span className="min-w-0 flex-1">
                <span
                  className={cn(
                    "block text-sm font-medium leading-snug",
                    item.done ? "text-muted-foreground" : "text-foreground"
                  )}
                >
                  {item.done ? <span className="sr-only">Done: </span> : null}
                  {item.label}
                </span>
                {/* Title only (owner 2026-12-01): the detail line made the list too long. */}
              </span>
              {item.badge ? (
                <span
                  className={cn(
                    "shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium tabular-nums",
                    BADGE[item.tone]
                  )}
                >
                  {item.badge}
                </span>
              ) : null}
            </>
          );
          return (
            <li key={item.id} className="border-b border-border/60 last:border-0">
              {item.href ? (
                <PrefetchLink
                  href={item.href}
                  prefetch
                  className="-mx-2 flex items-center gap-2.5 rounded-md px-2 py-2 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {row}
                </PrefetchLink>
              ) : (
                // The "all clear" row: nothing to drill into, so it is not a link.
                <div className="-mx-2 flex items-center gap-2.5 rounded-md px-2 py-2">{row}</div>
              )}
            </li>
          );
        })}
      </FadeScrollList>
    </Surface>
  );
}

export function SchoolQuickActionsPanel({
  isSuperAdminView,
  announcementsHref,
  transferHref,
  teachersHref,
  reportsHref,
}: {
  /** Hidden entirely when true — a Super Admin drilling in does not act, matching today's suppressed header buttons (section 3.8). */
  isSuperAdminView: boolean;
  announcementsHref: string;
  transferHref: string;
  teachersHref: string;
  reportsHref: string;
}) {
  if (isSuperAdminView) return null;

  const actions = [
    {
      id: "announcement",
      label: "Post an announcement",
      icon: Megaphone,
      href: announcementsHref,
      tone: "bg-aral-50 text-aral-strong hover:bg-aral-100 dark:bg-aral-950/40",
    },
    {
      id: "transfer",
      label: "Transfer learners",
      icon: ArrowRightLeft,
      href: transferHref,
      tone: "bg-success-50 text-success-strong hover:bg-success-100 dark:bg-success-950/40",
    },
    {
      id: "teachers",
      label: "Manage teachers",
      icon: Users,
      href: teachersHref,
      tone: "bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-950/40 dark:text-blue-200",
    },
    {
      id: "reports",
      label: "Generate a report",
      icon: FileBarChart,
      href: reportsHref,
      tone: "bg-warning-50 text-warning-strong hover:bg-warning-100 dark:bg-warning-950/40",
    },
  ];

  return (
    <Surface as="section" className="rounded-lg">
      <div className="flex items-center gap-3 px-4 pt-4 sm:px-5">
        <span
          aria-hidden
          className="flex size-10 shrink-0 items-center justify-center rounded-md icon-glass text-aral-strong"
        >
          <Zap className="size-5" />
        </span>
        <h2 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">
          Quick Actions
        </h2>
      </div>

      {/* One column, four rows (owner 2026-12-01). */}
      <ul className="grid grid-cols-1 gap-2 px-4 pb-4 pt-3 sm:px-5 sm:pb-5">
        {actions.map((a) => (
          <li key={a.id}>
            <PrefetchLink
              href={a.href}
              prefetch
              className={cn(
                "flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-4",
                a.tone
              )}
            >
              <a.icon aria-hidden className="size-5 shrink-0" />
              <span className="min-w-0 flex-1 leading-snug">{a.label}</span>
              <ChevronRight aria-hidden className="size-4 shrink-0" />
            </PrefetchLink>
          </li>
        ))}
      </ul>
    </Surface>
  );
}
