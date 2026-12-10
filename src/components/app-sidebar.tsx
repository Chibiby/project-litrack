"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { PrefetchLink } from "@/components/nav/prefetch-link";
import { NavLinkIcon } from "@/components/nav/nav-link-icon";
import { useNavPath } from "@/components/nav/nav-path";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { NavPrefetcher } from "@/components/nav-prefetcher";
import { UserAccountMenu } from "@/components/user-account-menu";
import { SignOutButton } from "@/components/sign-out-button";
import { ApsparkMark } from "@/components/brand/apspark-mark";
import { SantaHat } from "@/components/brand/santa-hat";
import { APSPARK_NAME, APSPARK_URL } from "@/lib/brand/apspark";
import { logoutAction } from "@/lib/actions/auth";
import { APP_VERSION } from "@/lib/releases";
import { getShellWarmHrefs } from "@/lib/nav/warm-hrefs";
import {
  roleHomePath,
  type AppRole,
} from "@/lib/auth/roles";
import { SIDEBAR_WIDTH_CLASS } from "@/lib/sidebar-layout";
import type { UserRole } from "@prisma/client";
import { Menu, Shield } from "lucide-react";
import { NavGlassIndicator } from "@/components/shell/nav-glass-indicator";
import {
  applyNavBadges,
  flattenNavGroups,
  formatNavBadge,
  getNavGroups,
  resolveActiveItemId,
  type NavBadges,
  type NavItem,
} from "@/lib/nav/nav-config";

interface AppSidebarProps {
  role: UserRole;
  userName: string;
  /** Omitted by the non-`RoleShell` fallback path, which has no user row to read it from. */
  avatarPath?: string | null;
  schoolName?: string;
  grades?: { id: string; label: string; hasAral?: boolean }[];
  isSuperAdminView?: boolean;
  viewedSchoolName?: string;
  /**
   * Overrides the label under the user's name in the account menu. Set it where
   * the role enum is not what the person is called — a Non-DepEd ARAL Volunteer
   * has the TEACHER role but is not a teacher. Defaults to the humanised role.
   */
  roleLabel?: string;
  /**
   * Renders the advisory-only `Learners` item inert with a "DepEd only" pill
   * rather than dropping it; see `NavOptions.isAralVolunteer`.
   */
  isAralVolunteer?: boolean;
  /**
   * Renders `Learners` and `End of Terms Reports` inert with a "Floating
   * teacher" pill instead of a "DepEd only" one; see `NavOptions.isFloating`.
   */
  isFloating?: boolean;
  /** See `NavOptions.hasSubjects`. */
  hasSubjects?: boolean;
  /**
   * Every advisory section this teacher holds, passed through to the nav; see
   * `NavOptions.advisoryPlacements`. The End of Terms Reports row no longer
   * depends on it (v2: one URL for every advisory).
   */
  advisoryPlacements?: { sectionId: string; gradeLevelId: string }[];
  /**
   * School Head only — teachers waiting on an approve/reject decision; see
   * `NavOptions.pendingTeacherCount`.
   */
  pendingTeacherCount?: number;
  /** Super Admin only — shows Developer Controls; see `NavOptions.isDeveloperAdmin`. */
  isDeveloperAdmin?: boolean;
  /** Work-waiting counts per row id; see `src/lib/nav/badges.ts`. */
  navBadges?: NavBadges;
  /** Desktop only — mobile Sheet always shows the full expanded chrome. */
  expanded?: boolean;
  /** Skip width transition until localStorage sync (avoids hydrate flash). */
  transitionsEnabled?: boolean;
}

function NavLink({
  item,
  isActive,
  onNavigate,
  onActivate,
  onSettled,
  fullPrefetch = false,
  collapsed = false,
}: {
  item: NavItem;
  isActive: boolean;
  onNavigate?: () => void;
  /** Records this row's click as the optimistic nav path. */
  onActivate?: () => void;
  /** Retires this row's optimistic highlight; see `NavLinkIconProps.onSettled`. */
  onSettled?: () => void;
  fullPrefetch?: boolean;
  collapsed?: boolean;
}) {
  const Icon = item.icon;

  // Two kinds of row cannot be clicked: one announced but not built, one built
  // but not open to this account. Both render as inert text rather than a
  // disabled link — a link that goes nowhere is worse than a label that says why
  // — and both carry no href and no tab stop, so keyboard users skip them
  // instead of landing on a dead end.
  //
  // `pillUpper` is the one thing that differs. "Soon" is a status word and
  // upper-cases cleanly, matching the roster's bulk-actions and profile-modal
  // treatment; an unavailability pill names a thing ("DepEd only") and
  // upper-casing would mangle the proper noun to DEPED.
  const inert: { pill: string; reason: string; pillUpper: boolean } | null =
    item.soon
      ? { pill: "Soon", reason: "soon", pillUpper: true }
      : item.unavailable
        ? { ...item.unavailable, pillUpper: false }
        : null;

  if (inert) {
    const row = (
      <div
        aria-disabled
        className={cn(
          "relative flex items-center rounded-lg text-sm font-medium text-muted-foreground/70",
          collapsed ? "justify-center px-2 py-2.5" : "gap-3 px-3 py-2.5"
        )}
      >
        <Icon className="h-4 w-4 shrink-0 text-muted-foreground/70" />
        {collapsed ? (
          // No room for the pill on the rail, so the state rides the same
          // top-right dot the badge uses — muted rather than violet, because
          // nothing here is waiting for the teacher.
          <span
            aria-hidden
            className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-muted-foreground/40"
          />
        ) : (
          <>
            {/* The label keeps its width; the pill gives way first when the
                row is short of room ("Floating teacher" beside "BOSY Report"). */}
            <span className="max-w-[60%] shrink-0 truncate">{item.label}</span>
            <span
              title={inert.pill}
              className={cn(
                "ml-auto min-w-0 truncate text-xs font-medium text-muted-foreground",
                inert.pillUpper && "uppercase tracking-wide"
              )}
            >
              {inert.pill}
            </span>
          </>
        )}
        {/* The pill has room for three words at most, so the full reason is
            carried here instead. An inert row has no tab stop and therefore no
            tooltip a keyboard can reach — this is what makes the reason
            available to a screen reader rather than to the mouse alone. */}
        <span className="sr-only">{`${item.label} — ${inert.reason}`}</span>
      </div>
    );

    // Always wrapped, with the tooltip content only on the rail: keeping the
    // element tree identical in both states means a collapse/expand updates
    // these rows instead of unmounting and remounting every one of them.
    return (
      <Tooltip delayDuration={300}>
        <TooltipTrigger asChild>{row}</TooltipTrigger>
        {collapsed ? (
          <TooltipContent side="right">{`${item.label} — ${inert.reason}`}</TooltipContent>
        ) : null}
      </Tooltip>
    );
  }

  const link = (
    <PrefetchLink
      href={item.href}
      {...(item.heavy ? { intent: false as const } : {})}
      {...(fullPrefetch ? { prefetch: true as const } : {})}
      onClick={() => {
        // Recorded before the drawer's own close callback runs, so the highlight
        // has already moved by the time the sheet starts animating away.
        onActivate?.();
        onNavigate?.();
      }}
      aria-label={collapsed ? item.label : undefined}
      aria-current={isActive ? "page" : undefined}
      data-nav-active={isActive ? "true" : undefined}
      className={cn(
        "relative z-10 flex items-center rounded-xl text-sm font-medium transition-colors",
        collapsed ? "justify-center px-2 py-3" : "gap-3 px-3.5 py-3",
        isActive
          ? // The active row (the page you are on *or on your way to* —
            // `isActive` is resolved from the optimistic nav path, so it moves
            // in the same frame as the click) paints no fill of its own: one
            // liquid-glass pill, NavGlassIndicator, slides behind it.
            "font-semibold text-white"
          : // The row a click cannot light this way: one whose navigation was
            // started by something other than its own record — a link the
            // provider never saw, or a sidebar mounted with no provider at all.
            // A mouse user is already sitting on it, so `hover:` has that
            // covered; this is what a keyboard user gets for a row activated by
            // Enter, which would otherwise change nothing but its icon.
            "text-foreground/80 hover:bg-glass/35 hover:text-foreground has-[[data-nav-pending]]:bg-glass/35 has-[[data-nav-pending]]:text-foreground dark:hover:bg-glass/[0.06] dark:has-[[data-nav-pending]]:bg-glass/[0.06]"
      )}
    >
      <NavLinkIcon
        icon={item.icon}
        onSettled={onSettled}
        className={cn(
          "h-[1.125rem] w-[1.125rem] shrink-0",
          isActive ? "text-white" : "text-foreground/70"
        )}
      />
      {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
      {item.badge ? (
        collapsed ? (
          <span
            aria-hidden
            className={cn(
              "absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full",
              isActive ? "bg-primary-foreground" : "bg-primary"
            )}
          />
        ) : (
          // Blue with a white number; white with a blue number only on the
          // current row (owner 2026-12-01), so it never sinks into the blue
          // active pill. Hover keeps the blue badge.
          <span
            className={cn(
              "flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs font-medium tabular-nums transition-colors",
              isActive
                ? "bg-primary-foreground text-primary"
                : "bg-primary text-primary-foreground"
            )}
          >
            {formatNavBadge(item.badge)}
            <span className="sr-only"> waiting</span>
          </span>
        )
      ) : null}
    </PrefetchLink>
  );

  // Same stable tree as the inert row above: toggling the rail must not
  // remount every nav link (and its prefetch and icon state) twice per click.
  return (
    <Tooltip delayDuration={300}>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      {collapsed ? <TooltipContent side="right">{item.label}</TooltipContent> : null}
    </Tooltip>
  );
}

export function AppSidebar({
  role,
  userName,
  avatarPath = null,
  schoolName,
  grades,
  isSuperAdminView,
  viewedSchoolName,
  roleLabel: roleLabelOverride,
  isAralVolunteer,
  isFloating,
  hasSubjects,
  advisoryPlacements,
  pendingTeacherCount,
  isDeveloperAdmin,
  navBadges,
  expanded = true,
  transitionsEnabled = true,
}: AppSidebarProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [prevPathname, setPrevPathname] = useState(pathname);
  const navGroups = useMemo(
    () =>
      applyNavBadges(
        getNavGroups(role, grades ?? [], {
          isAralVolunteer,
          isFloating,
          hasSubjects,
          advisoryPlacements,
          pendingTeacherCount,
          isDeveloperAdmin,
        }),
        navBadges
      ),
    [role, grades, isAralVolunteer, isFloating, hasSubjects, advisoryPlacements, pendingTeacherCount, isDeveloperAdmin, navBadges]
  );
  const navItems = useMemo(() => flattenNavGroups(navGroups), [navGroups]);
  // `navPath`, not `pathname`: during a click the router has not committed yet
  // this is the href the person is on their way to, which is what moves the
  // highlight — and `aria-current` with it — on click rather than on arrival.
  //
  // Where two live rows share an href (a teacher with zero or 2+ ARAL grades has
  // both ARAL rows pointing at `/teacher/aral`), `resolveActiveItemId` awards the
  // first in list order. That is the same row it would award on arrival, so the
  // optimistic highlight lands where the committed one does — earlier, not
  // elsewhere.
  const { navPath, markPending, clearPending } = useNavPath();
  const activeItemId = resolveActiveItemId(navPath, navItems);
  const roleLabel = roleLabelOverride ?? role.toLowerCase().replaceAll("_", " ");
  const collapsed = !expanded;

  // Closes the phone drawer on any route change, including ones that did not
  // go through a NavLink's own onNavigate (back/forward, a hard redirect).
  // Adjusted during render rather than in an effect so the closed drawer never
  // has a chance to paint over the new route first.
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setMobileOpen(false);
  }

  const homeHref = roleHomePath(role);
  const accountRole = role as AppRole;
  const prefetchHrefs = useMemo(() => getShellWarmHrefs(role), [role]);
  const prefetchKey = `${role}:${prefetchHrefs.join("|")}`;

  const renderSidebarContent = (
    onNavigate?: () => void,
    opts?: { collapsed?: boolean; phone?: boolean }
  ) => {
    const isCollapsed = opts?.collapsed ?? false;
    // v2: the phone drawer carries no account block — the top bar avatar menu
    // holds Profile, Settings and Sign out there (mockup image 4).
    const showAccount = !opts?.phone;

    return (
      <div className="flex h-full flex-col">
        <div
          className={cn(
            "flex min-h-[calc(var(--app-chrome-header-height)+1rem)] shrink-0 flex-col justify-center pt-4",
            isCollapsed ? "px-2" : "px-4",
            // Phone drawer: leave room for the sheet's close button (top right)
            // so the school name truncates before it instead of running under it.
            opts?.phone && "pr-14"
          )}
        >
          <Link
            href={homeHref}
            prefetch={true}
            onClick={() => {
              // The wordmark is a nav row in disguise — it lands on the same
              // dashboard the first item does, so it moves the same highlight.
              markPending(homeHref);
              onNavigate?.();
            }}
            className={cn(
              "flex items-center font-semibold",
              isCollapsed ? "justify-center" : "gap-3"
            )}
            aria-label="LITRACK home"
          >
            <span className="relative shrink-0">
              <Image
                src="/logo.webp"
                alt="ARAL Program logo"
                width={36}
                height={48}
                className="h-12 w-auto"
              />
              <SantaHat className="absolute -top-[14px] left-[1.5px] h-6 w-7 -scale-x-100 drop-shadow-sm" />
            </span>
            {!isCollapsed && (
              <div className="flex min-w-0 flex-col">
                <span className="text-lg font-extrabold leading-tight tracking-tight text-foreground">LITRACK</span>
                {schoolName && (
                  <span className="max-w-[160px] truncate text-sm text-muted-foreground">
                    {schoolName}
                  </span>
                )}
              </div>
            )}
          </Link>

          {isSuperAdminView && viewedSchoolName && (
            isCollapsed ? (
              <Tooltip delayDuration={300}>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    className="mt-3 h-auto w-full justify-center rounded-lg border border-warning-200 bg-warning-50 p-2 text-warning-700 hover:bg-warning-100 dark:border-warning-900/60 dark:bg-warning-950/40 dark:text-warning-300 dark:hover:bg-warning-900/40"
                    aria-label={`Viewing: ${viewedSchoolName}`}
                  >
                    <Shield className="h-3.5 w-3.5 shrink-0" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right">Viewing: {viewedSchoolName}</TooltipContent>
              </Tooltip>
            ) : (
              <div className="mt-3 flex items-center gap-1.5 rounded-lg border border-warning-200 bg-warning-50 px-2.5 py-1.5 text-xs text-warning-700 dark:border-warning-900/60 dark:bg-warning-950/40 dark:text-warning-300">
                <Shield className="h-3 w-3 shrink-0" />
                <span className="truncate">Viewing: {viewedSchoolName}</span>
              </div>
            )
          )}
        </div>

        {/* Padding sits inside the scroll viewport, not on it: the viewport
            clips, so padding outside it cut the active pill's shadow off at
            the pill's own edges. */}
        {/* Radix wraps the content in a `display: table` div that grows to
            the widest row, so a long label pushed the menu past its panel
            instead of truncating. A block wrapper keeps it to the panel. */}
        <ScrollArea className="flex-1 [&>[data-radix-scroll-area-viewport]>div]:!block">
          <div className={cn("pb-5 pt-2", isCollapsed ? "px-1.5" : "px-3")}>
            <nav aria-label="Primary" className="group/nav relative space-y-7">
              {navGroups.map((group, groupIndex) => (
                <div key={group.label ?? `group-${groupIndex}`} className="space-y-1">
                  {group.label && !isCollapsed ? (
                    <p className="mb-1.5 px-3 text-xs font-normal text-muted-foreground/70">
                      {group.label}
                    </p>
                  ) : null}
                  {group.items.map((item) => (
                    <NavLink
                      key={item.id}
                      item={item}
                      isActive={item.id === activeItemId}
                      onNavigate={onNavigate}
                      onActivate={() => markPending(item.href)}
                      onSettled={() => clearPending(item.href)}
                      fullPrefetch={item.href === homeHref}
                      collapsed={isCollapsed}
                    />
                  ))}
                </div>
              ))}
              {/* Last child with no top margin: `space-y-5` would otherwise push
                  the absolute pill 1.25rem below the row it measures. */}
              <NavGlassIndicator className="!mt-0 border-transparent bg-primary shadow-md dark:border-transparent dark:bg-blue-600" activeKey={activeItemId ?? ""} />
            </nav>
          </div>
        </ScrollArea>

        <div className={cn("shrink-0 space-y-1 py-3", isCollapsed ? "px-1.5" : "px-3")}>
          {/*
            Above the account block, the quietest line in the rail: it answers
            "which version am I on" and leads to what changed, and nobody needs
            it on the way to anything else. The collapsed rail is icon-width, so
            it keeps only the version rather than force the rail wider. Two
            links share the line: the version leads to what changed, the
            Apspark credit opens the developer's page in a new tab. The mark
            swaps to the brand kit's paper colourway in dark mode — the ink one
            vanishes on a dark rail.
          */}
          {isCollapsed ? (
            <Link
              href="/releases"
              onClick={onNavigate}
              className="flex items-center justify-center rounded-md py-1 text-xs text-muted-foreground/80 transition-colors hover:text-foreground"
              title={`LITRACK v${APP_VERSION} — what's new`}
            >
              {`v${APP_VERSION}`}
            </Link>
          ) : (
            <div className="flex items-center gap-1 px-3 py-1 text-xs text-muted-foreground/80">
              <Link
                href="/releases"
                onClick={onNavigate}
                className="rounded-sm transition-colors hover:text-foreground"
                title={`LITRACK v${APP_VERSION} — what's new`}
              >
                {`LITRACK v${APP_VERSION}`}
              </Link>
              <span>by</span>
              <a
                href={APSPARK_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 rounded-sm transition-colors hover:text-foreground"
                title={`${APSPARK_NAME} on Facebook (opens in a new tab)`}
              >
                <ApsparkMark className="h-3.5 w-3.5 shrink-0 dark:hidden" />
                <ApsparkMark
                  className="hidden h-3.5 w-3.5 shrink-0 dark:block"
                  ink="#F2EFE8"
                  accent="#D08A5E"
                />
                <span>{APSPARK_NAME}</span>
              </a>
            </div>
          )}
          {showAccount ? (
            <>
              <UserAccountMenu
                role={accountRole}
                userName={userName}
                avatarPath={avatarPath ?? null}
                roleLabel={roleLabel}
                side="top"
                align="start"
                collapsed={isCollapsed}
                className={isCollapsed ? "w-full justify-center" : "w-full justify-start"}
              />
              <form action={logoutAction}>
                <SignOutButton
                  className={cn(
                    "w-full text-muted-foreground hover:text-foreground",
                    isCollapsed ? "justify-center px-2" : "justify-start px-3"
                  )}
                  iconOnly={isCollapsed}
                />
              </form>
            </>
          ) : null}
        </div>
      </div>
    );
  };

  return (
    <TooltipProvider delayDuration={300}>
      <NavPrefetcher cacheKey={prefetchKey} hrefs={prefetchHrefs} />

      {/* Desktop — width paired with CONTENT_OFFSET_CLASS in role-shell / app-shell.
          The aside keeps that full width so the content offset is unchanged;
          inside it the rail floats as a rounded pane of frosted glass, inset
          8px top and bottom (the floating header's top margin) and 12px from
          the left, the same recipe as the scrolled header. */}
      <aside
        className={cn(
          // Starts below the Test Lab banner, as the header does.
          "fixed bottom-0 left-0 top-[var(--impersonation-banner-height,0px)] z-40 hidden flex-col py-2 pl-3 lg:flex",
          transitionsEnabled && "sidebar-rail-motion will-change-[width]",
          collapsed ? SIDEBAR_WIDTH_CLASS.collapsed : SIDEBAR_WIDTH_CLASS.expanded
        )}
      >
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border liquid-glass">
          {renderSidebarContent(undefined, { collapsed })}
        </div>
      </aside>

      {/* Mobile Sheet — always full labels; collapse is desktop-only */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="fixed left-4 top-[calc(var(--impersonation-banner-height,0px)+var(--app-chrome-header-height)/2)] z-50 -translate-y-1/2 lg:hidden"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
            <span className="sr-only">Open menu</span>
          </Button>
        </SheetTrigger>
        <SheetContent
          side="left"
          // Glass that stays readable: the backdrop is a light dim plus a blur
          // (not 80% black, which turned translucent glass a murky grey), and
          // the drawer keeps enough tint for its links to read over any page.
          overlayClassName="bg-black/30 backdrop-blur-md dark:bg-black/50"
          className="liquid-glass w-72 max-w-[85vw] border-r bg-[hsl(var(--surface)/0.8)] p-0 shadow-2xl backdrop-blur-xl backdrop-saturate-150 data-[state=closed]:duration-fast data-[state=open]:duration-base dark:bg-[hsl(var(--surface)/0.75)]"
          // Start focus on the current page's link rather than the close
          // button, so opening the menu doesn't ring the X in the corner.
          onOpenAutoFocus={(event) => {
            const current = (event.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>(
              '[aria-current="page"]'
            );
            if (current) {
              event.preventDefault();
              current.focus();
            }
          }}
        >
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          {renderSidebarContent(() => setMobileOpen(false), { collapsed: false, phone: true })}
        </SheetContent>
      </Sheet>
    </TooltipProvider>
  );
}
