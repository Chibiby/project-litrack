"use client";

import { Suspense, useMemo, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { CalendarDays, Menu } from "lucide-react";
import { UserAccountMenu } from "@/legacy/components/user-account-menu";
import { roleHomePath, type AppRole } from "@/lib/auth/roles";
import { SCHOOL_TIME_ZONE, formatLocalDateKey, schoolToday } from "@/lib/date-keys";
import { MonthCalendar } from "@/legacy/components/shell/month-calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/legacy/components/ui/popover";
import { HeaderSearch } from "@/legacy/components/shell/header-search";
import {
  NotificationsMenu,
  NotificationsMenuAsync,
  type ShellNotification,
} from "@/legacy/components/shell/notifications-menu";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { SchoolYearBadge, type HeaderSchoolYearGate } from "@/components/shell/school-year-badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { getNavGroups, type NavGrade } from "@/legacy/lib/nav/nav-config";
import { ADMIN_ROUTES } from "@/lib/routes/admin";
import { SCHOOL_HEAD_ROUTES } from "@/legacy/lib/routes/school-head";
import { DISTRICT_ROUTES } from "@/lib/routes/district";
import type { UserRole } from "@prisma/client";
import { cn } from "@/lib/utils";

/** True once the window has scrolled away from the top. Server render: false. */
function subscribeScroll(onChange: () => void) {
  window.addEventListener("scroll", onChange, { passive: true });
  return () => window.removeEventListener("scroll", onChange);
}
function useScrolled(): boolean {
  return useSyncExternalStore(
    subscribeScroll,
    () => window.scrollY > 0,
    () => false
  );
}

const SEARCH_HREF: Record<UserRole, string> = {
  SUPER_ADMIN: ADMIN_ROUTES.schools,
  SCHOOL_HEAD: SCHOOL_HEAD_ROUTES.teachers,
  TEACHER: "/teacher/learners",
  DISTRICT_ADMIN: DISTRICT_ROUTES.schools,
};

/**
 * What each role can actually match, named honestly. The box searches records
 * and pages now, and a placeholder that says "Search learners" on a field that
 * also finds teachers, sections and pages under-sells it — while one that says
 * "everything" over-sells it, since `globalSearch` scopes results by role.
 */
const SEARCH_PLACEHOLDER: Record<UserRole, string> = {
  SUPER_ADMIN: "Search schools, learners, pages…",
  SCHOOL_HEAD: "Search learners, teachers, pages…",
  TEACHER: "Search your learners and pages…",
  DISTRICT_ADMIN: "Search your schools and pages…",
};

/**
 * Top bar for role shells. Lives OUTSIDE the content panel (spec R1) so the
 * page below can render independently elevated cards on the workspace ground.
 */
export function AppHeader({
  role,
  userName,
  avatarPath,
  schoolName,
  roleLabel,
  grades,
  notifications,
  isAralVolunteer,
  isFloating,
  isDeveloperAdmin,
  advisoryPlacements,
  schoolYearGate,
  expanded,
  onToggleSidebar,
}: {
  role: UserRole;
  /** Phone top bar only: avatar initials and account menu (v2). */
  userName?: string;
  /** Phone top bar only: the account menu's avatar photo, when there is one. */
  avatarPath?: string | null;
  /** Phone top bar only: shown under the wordmark (v2). */
  schoolName?: string;
  roleLabel?: string;
  grades?: NavGrade[];
  /**
   * `undefined` or a resolved list renders `NotificationsMenu` immediately
   * (teacher/school-head today). A promise (admin, started without awaiting
   * in the layout) is unwrapped behind its own `Suspense` boundary so the
   * rest of the chrome does not wait on the chat query.
   */
  notifications?: ShellNotification[] | Promise<ShellNotification[]>;
  /**
   * Renders the advisory-only `Learners` nav item inert and drops the search box,
   * whose target is that roster; see `NavOptions.isAralVolunteer`.
   */
  isAralVolunteer?: boolean;
  /**
   * Same treatment as `isAralVolunteer` — inert nav items and a dropped search
   * box — for a DepEd teacher whose `advisoryMode` is FLOATING; see
   * `NavOptions.isFloating`.
   */
  isFloating?: boolean;
  /** Super Admin only — Developer Controls pages join the search; see `NavOptions.isDeveloperAdmin`. */
  isDeveloperAdmin?: boolean;
  /**
   * Every advisory section this teacher holds, so the search's page list
   * carries the same "End of Terms Reports" target the rail does; see
   * `NavOptions.advisoryPlacements`.
   */
  advisoryPlacements?: { sectionId: string; gradeLevelId: string }[];
  /**
   * The school-year gate (`getGateForUser`), resolved or as a promise the layout
   * did not await. Closed → a "No active school year" badge; null → nothing.
   */
  schoolYearGate?: HeaderSchoolYearGate | null | Promise<HeaderSchoolYearGate | null>;
  expanded: boolean;
  onToggleSidebar: () => void;
}) {
  const navGroups = useMemo(
    () =>
      getNavGroups(role, grades ?? [], {
        isAralVolunteer,
        isFloating,
        advisoryPlacements,
        isDeveloperAdmin,
      }),
    [role, grades, isAralVolunteer, isFloating, advisoryPlacements, isDeveloperAdmin]
  );
  // The pages the header search can jump to are exactly the rows this role's nav
  // renders — derived from it rather than listed again, so a nav item that is
  // hidden or made inert for a role can never be reachable through search.
  const searchPages = useMemo(
    () =>
      navGroups.flatMap((group) =>
        group.items
          // `soon` and `unavailable` are the two inert states, and every other
          // resolver skips them too — a row that cannot be clicked in the rail
          // must not become clickable through search.
          .filter((item) => !item.soon && !item.unavailable)
          .map((item) => ({ label: item.label, href: item.href }))
      ),
    [navGroups]
  );

  // Today in the school's zone, e.g. "Sunday, September 13, 2026". Rendered on
  // the client, so hydration may differ by a render at midnight — hence
  // suppressHydrationWarning on the element.
  const todayLabel = new Intl.DateTimeFormat("en-US", {
    timeZone: SCHOOL_TIME_ZONE,
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date());
  const todayKey = formatLocalDateKey(schoolToday());

  const scrolled = useScrolled();

  return (
    // Transparent at the top of the page, so the light-rays background shows
    // through behind it. Once the page scrolls, the bar lifts off into a
    // floating pane of frosted glass: inset from the edges, rounded, with a
    // translucent fill and backdrop blur, so content sliding under it stays
    // a soft blur behind the controls. The side inset (16px, 24px from lg)
    // equals the page's own `p-4 lg:p-6`, so the pane lines up with the
    // cards below it. The header box itself keeps its
    // height either way, so nothing below it moves. (It is a flex box so the
    // pane's top margin is kept rather than collapsing through it.)
    <header className="sticky top-[var(--impersonation-banner-height,0px)] z-30 flex h-[var(--app-chrome-header-height)]">
      <div
        className={cn(
          // flex-1 rather than an explicit width: the pane's width follows from
          // its margins, so only margins animate on scroll. An animated width
          // also eased behind the page whenever the sidebar was toggled, which
          // read as lag.
          "flex min-w-0 flex-1 items-center gap-3 border px-4 transition-[margin,height,border-radius,background-color,border-color,box-shadow] duration-base ease-in-out lg:gap-4 lg:px-6",
          scrolled
            ? "mx-4 mt-2 h-[calc(100%-0.75rem)] rounded-2xl border-white/40 bg-glass/25 shadow-glass backdrop-blur-md lg:mx-6 dark:border-white/10 dark:bg-glass/[0.06]"
            : "h-full rounded-none border-transparent bg-transparent"
        )}
      >
        {/* Mobile: spacer for the floating Sheet trigger. Desktop: collapse toggle. */}
        <div className="w-8 shrink-0 lg:hidden" />

        {/* Phone brand block (mockup image 4): logo, wordmark and school. */}
        <Link
          href={roleHomePath(role)}
          aria-label="LITRACK home"
          className={cn(
            "flex min-w-0 flex-1 items-center justify-center gap-2 lg:hidden",
            !isAralVolunteer && !isFloating && "md:max-lg:justify-start"
          )}
        >
          <Image src="/logo.webp" alt="" width={30} height={40} className="h-9 w-auto shrink-0" />
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="text-base font-extrabold tracking-tight text-foreground">LITRACK</span>
            {schoolName ? (
              <span className="truncate text-xs text-muted-foreground">{schoolName}</span>
            ) : null}
          </span>
        </Link>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="hidden shrink-0 lg:inline-flex"
          onClick={onToggleSidebar}
          aria-label={expanded ? "Collapse sidebar" : "Expand sidebar"}
          aria-expanded={expanded}
        >
          <Menu className="h-5 w-5" aria-hidden />
        </Button>

        {/* v2: no page title in the bar on any page. Every page names itself
            in its own banner or heading, so the bar stays the same everywhere:
            menu toggle on the left; search, notifications, theme and date on
            the right, the search sitting just left of the bell. */}
        <div className="hidden flex-1 md:block" />
        {/* Every role, every width: read-only warning when no school year is open. */}
        <SchoolYearBadge gate={schoolYearGate} isDivisionAdmin={role === "SUPER_ADMIN"} />
        {/* The teacher target is the advisory roster, so a volunteer — or a
            floating teacher, who has declared they will not advise one — has
            nothing to search. Hidden rather than pointed at the ARAL roster,
            which does not read `?q=` — a box that silently drops the query is
            worse than no box.
            Deliberately not symmetric with the nav, which keeps `Learners` as an
            inert row: a labelled row can carry the reason it is shut, an empty
            input cannot, and typing into one only to be turned away is a worse
            answer than its absence. The spacer before it absorbs the width. */}
        {!isAralVolunteer && !isFloating && (
          <HeaderSearch
            searchHref={SEARCH_HREF[role]}
            placeholder={SEARCH_PLACEHOLDER[role]}
            pages={searchPages}
            // Rests narrow, showing only its shortcut; widens while hovered,
            // focused or holding text, so typing never happens in a cramped box.
            className="hidden w-52 max-w-sm transition-[width] duration-base ease-standard focus-within:w-96 hover:w-96 data-[filled]:w-96 motion-reduce:transition-none md:max-lg:block md:max-lg:max-w-xs lg:block"
          />
        )}

        <div className="hidden lg:contents">
          {Array.isArray(notifications) || notifications === undefined ? (
            <NotificationsMenu notifications={notifications ?? []} />
          ) : (
            <Suspense fallback={<NotificationsMenu notifications={[]} />}>
              <NotificationsMenuAsync notifications={notifications} />
            </Suspense>
          )}
          <ThemeToggle />
          <Separator orientation="vertical" className="h-6" />
          {/* The date opens a read-only month calendar (the same one the
              dashboard card shows), in a glass popover. */}
          <Popover>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                className="hidden h-9 items-center gap-2 whitespace-nowrap rounded-full px-3 text-sm font-medium text-foreground hover:bg-glass/40 data-[state=open]:bg-glass/50 dark:hover:bg-glass/10 dark:data-[state=open]:bg-glass/10 xl:flex"
                aria-label={`${todayLabel}. Open calendar`}
                suppressHydrationWarning
              >
                <CalendarDays aria-hidden className="size-4 text-muted-foreground" />
                {todayLabel}
              </Button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              sideOffset={10}
              className="w-80 rounded-2xl border-white/50 bg-glass/40 shadow-float backdrop-blur-xl dark:border-white/10 dark:bg-[hsl(var(--surface)/0.55)]"
            >
              <MonthCalendar todayKey={todayKey} />
            </PopoverContent>
          </Popover>
        </div>

        {/* Phone: account avatar in place of the desktop cluster (image 4). */}
        {userName ? (
          <UserAccountMenu
            role={role as AppRole}
            userName={userName}
            avatarPath={avatarPath ?? null}
            roleLabel={roleLabel ?? role.toLowerCase().replaceAll("_", " ")}
            variant="avatar"
            className="lg:hidden"
          />
        ) : (
          <div className="w-8 shrink-0 lg:hidden" />
        )}
      </div>
    </header>
  );
}
