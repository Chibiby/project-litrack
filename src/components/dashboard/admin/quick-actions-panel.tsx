import { PrefetchLink } from "@/components/nav/prefetch-link";
import { Surface } from "@/components/ui/surface";
import { cn } from "@/lib/utils";
import { RevealList } from "@/components/ui/reveal-children";
import { ADMIN_ROUTES } from "@/lib/routes/admin";
import {
  BarChart3,
  ChevronRight,
  KeyRound,
  LifeBuoy,
  Plus,
  ScrollText,
  Zap,
  type LucideIcon,
} from "lucide-react";

/**
 * The Super Admin's Quick Actions. Same anatomy as `SchoolQuickActionsPanel`
 * (`src/components/dashboard/school-head/attention-panel.tsx`), which hard-codes
 * the School Head's four destinations and hides itself for a Super Admin.
 */
const BASE_ACTIONS = [
  {
    id: "new-school",
    label: "Add a school",
    icon: Plus,
    href: ADMIN_ROUTES.newSchool,
  },
  {
    id: "accounts",
    label: "Manage teachers",
    icon: KeyRound,
    href: ADMIN_ROUTES.teachers,
  },
  {
    id: "support",
    label: "Open support inbox",
    icon: LifeBuoy,
    href: ADMIN_ROUTES.support,
  },
] as const;

/** Developer Admin: the audit log, part of Developer Controls. */
const AUDIT_ACTION = {
  id: "audit",
  label: "Review the audit log",
  icon: ScrollText,
  href: ADMIN_ROUTES.audit,
} as const;

/** Division Admin: the audit log is hidden from them, so the fourth slot is the summary. */
const SUMMARY_ACTION = {
  id: "summary",
  label: "View division summary",
  icon: BarChart3,
  href: ADMIN_ROUTES.divisionSummary,
} as const;

export function AdminQuickActionsPanel({ isDeveloperAdmin }: { isDeveloperAdmin: boolean }) {
  return (
    <QuickActionsCard
      actions={[...BASE_ACTIONS, isDeveloperAdmin ? AUDIT_ACTION : SUMMARY_ACTION]}
    />
  );
}

export type QuickActionLink = {
  id: string;
  label: string;
  icon: LucideIcon;
  href: string;
};

/** The dashboard Quick Actions card; the teacher dashboard passes its own links. */
export function QuickActionsCard({ actions }: { actions: readonly QuickActionLink[] }) {
  return (
    <Surface as="section" className="rounded-lg">
      <div className="flex items-center gap-3 px-4 pt-4 sm:px-5">
        <span
          aria-hidden
          className="flex size-10 shrink-0 items-center justify-center rounded-md icon-glass text-blue-700 dark:text-blue-200"
        >
          <Zap className="size-5" />
        </span>
        <h2 className="text-base font-semibold tracking-tight text-foreground">
          Quick Actions
        </h2>
      </div>

      <RevealList className="grid grid-cols-2 gap-2.5 px-4 pb-4 pt-3 sm:gap-3 sm:px-5 sm:pb-5 lg:grid-cols-4 xl:grid-cols-1">
        {actions.map((a) => (
          <li key={a.id}>
            <PrefetchLink
              href={a.href}
              prefetch
              className={cn(
                "flex h-full min-h-12 items-center gap-2.5 rounded-lg px-3 py-3.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-3 sm:px-4",
                // Liquid glass, like the card around it (owner 2026-12-03).
                "liquid-tile text-blue-700 hover:bg-blue-50/60 dark:text-blue-200 dark:hover:bg-blue-950/40"
              )}
            >
              <a.icon aria-hidden className="size-5 shrink-0" />
              <span className="min-w-0 flex-1 leading-snug">{a.label}</span>
              <ChevronRight aria-hidden className="size-4 shrink-0 opacity-60" />
            </PrefetchLink>
          </li>
        ))}
      </RevealList>
    </Surface>
  );
}
