"use client";

import { AppSidebar } from "./app-sidebar";
import { AssistantWidget } from "@/components/assistant/assistant-widget";
import { NavPathProvider } from "@/components/nav/nav-path";
import { AppHeader } from "@/components/shell/app-header";
import { ReleaseNotesModal } from "@/components/release-notes-modal";
import type { ShellNotification } from "@/components/shell/notifications-menu";
import type { HeaderSchoolYearGate } from "@/components/shell/school-year-badge";
import { useSidebarExpanded } from "@/hooks/use-sidebar-expanded";
import { useNavBadges } from "@/components/nav/use-nav-badges";
import type { NavBadges } from "@/lib/nav/nav-config";
import { CONTENT_OFFSET_CLASS } from "@/lib/sidebar-layout";
import { APP_RAY_PALETTE, LightRays } from "@/components/ui/light-rays";
import { Snowfall } from "@/components/ui/snowfall";
import { SnowScrollTempo } from "@/components/ui/snow-scroll-tempo";
import { cn } from "@/lib/utils";
import type { UserRole } from "@prisma/client";
import { TeacherPresenceHeartbeat } from "@/components/presence/teacher-presence-heartbeat";
import { SessionKeepAlive } from "@/components/session/session-keep-alive";
import { RoleShellContext, useRoleShell } from "@/components/role-shell-context";

export { useRoleShell };

interface RoleShellProps {
  role: UserRole;
  /** Keys the "hide the assistant on this phone" preference to this account. */
  userId: string;
  userName: string;
  avatarPath: string | null;
  schoolName?: string;
  grades?: { id: string; label: string; hasAral?: boolean }[];
  isSuperAdminView?: boolean;
  viewedSchoolName?: string;
  /** Account-menu label when the role enum is not what the person is called. */
  roleLabel?: string;
  /**
   * Renders the advisory-only `Learners` item inert rather than dropping it, and
   * drops the header search that targets it; see `NavOptions.isAralVolunteer`.
   */
  isAralVolunteer?: boolean;
  /**
   * Renders the same two class-bound items inert with a "Floating teacher" pill
   * for a DepEd teacher whose `advisoryMode` is FLOATING; see
   * `NavOptions.isFloating`. Also drops the header search, same as
   * `isAralVolunteer`.
   */
  isFloating?: boolean;
  /** Teacher holds a subject; see `NavOptions.hasSubjects`. */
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
  /**
   * Either the resolved list (teacher/school-head, which pass nothing today —
   * `undefined` renders the menu's empty state immediately) or a promise the
   * layout started without awaiting (admin), unwrapped in `AppHeader` behind a
   * `Suspense` boundary so the chrome paints before the chat query resolves.
   */
  notifications?: ShellNotification[] | Promise<ShellNotification[]>;
  /** School-year gate for the header badge; see `AppHeader.schoolYearGate`. */
  schoolYearGate?: HeaderSchoolYearGate | null | Promise<HeaderSchoolYearGate | null>;
  /**
   * Whether a model backend is configured, read from server env by the layout.
   *
   * Drives one thing: whether the assistant tells people their question is sent
   * to Google. With no key nothing is sent, and saying otherwise would be a
   * false privacy notice — which is worse than none.
   */
  aiEnabled?: boolean;
  /**
   * The release this user has acknowledged — `User.lastSeenReleaseVersion`,
   * taken from the row the layout already loaded, so the common path (nothing
   * to show) costs no extra query. `null` means they have acknowledged none.
   */
  lastSeenReleaseVersion?: string | null;
  /** Mount the active-app heartbeat for a real, non-impersonated teacher. */
  trackTeacherPresence?: boolean;
  /**
   * Sidebar badge counts (`src/lib/nav/badges.ts`). A promise is passed
   * unresolved so the chrome paints before the counts arrive.
   */
  navBadges?: NavBadges | Promise<NavBadges>;
  /** Admin consoles: re-read the Support badge every 30 s (`/api/nav/badges`). */
  pollNavBadges?: boolean;
  children: React.ReactNode;
}

/**
 * Persistent dashboard chrome for role route segments.
 * Desktop content uses CONTENT_OFFSET_CLASS (margin) paired 1:1 with sidebar width
 * so the inset panel never underlaps the fixed rail.
 */
export function RoleShell({
  role,
  userId,
  userName,
  avatarPath,
  schoolName,
  grades,
  isSuperAdminView,
  viewedSchoolName,
  roleLabel,
  isAralVolunteer,
  isFloating,
  hasSubjects,
  advisoryPlacements,
  pendingTeacherCount,
  isDeveloperAdmin,
  notifications,
  schoolYearGate,
  aiEnabled,
  lastSeenReleaseVersion,
  trackTeacherPresence = false,
  navBadges,
  pollNavBadges = false,
  children,
}: RoleShellProps) {
  const { expanded, toggle, hydrated } = useSidebarExpanded();
  const badges = useNavBadges(navBadges, pollNavBadges);

  return (
    <RoleShellContext.Provider value={true}>
      {/* Wraps the rail and the header together: they are the two consumers of
          the optimistic nav path and this is the deepest node containing both.
          {children} stays server-rendered either way — the provider is a client
          boundary, not a client subtree. */}
      <NavPathProvider>
        <div className="min-h-screen bg-background">
          <AppSidebar
            role={role}
            userName={userName}
            avatarPath={avatarPath}
            schoolName={schoolName}
            grades={grades}
            isSuperAdminView={isSuperAdminView}
            viewedSchoolName={viewedSchoolName}
            roleLabel={roleLabel}
            isAralVolunteer={isAralVolunteer}
            isFloating={isFloating}
            hasSubjects={hasSubjects}
            advisoryPlacements={advisoryPlacements}
            pendingTeacherCount={pendingTeacherCount}
            isDeveloperAdmin={isDeveloperAdmin}
            navBadges={badges}
            expanded={expanded}
            transitionsEnabled={hydrated}
          />

          {/* Exact ml match to sidebar width — no underlap (do not use smaller pl).
              The margin is NOT animated: easing it re-laid out and re-blurred
              every frosted card on the page on every frame, which made the
              sidebar toggle stutter. The page moves once; only the rail eases. */}
          <div
            className={cn(
              expanded
                ? CONTENT_OFFSET_CLASS.expanded
                : CONTENT_OFFSET_CLASS.collapsed
            )}
          >
            {/* Header sits OUTSIDE the content panel (spec R1): full-bleed bar,
                then page content on the workspace ground with gutters. */}
            <AppHeader
              role={role}
              userName={userName}
              avatarPath={avatarPath}
              schoolName={schoolName}
              roleLabel={roleLabel}
              grades={grades}
              notifications={notifications}
              schoolYearGate={schoolYearGate}
              isAralVolunteer={isAralVolunteer}
              isFloating={isFloating}
              hasSubjects={hasSubjects}
              isDeveloperAdmin={isDeveloperAdmin}
              advisoryPlacements={advisoryPlacements}
              expanded={expanded}
              onToggleSidebar={toggle}
            />

            {/* isolate: the light rays sit at -z-10 inside this panel, so they
                paint above its background but under every page. Fixed, so they
                stay put while the page scrolls. */}
            <div className="relative isolate min-h-[calc(100dvh-var(--app-chrome-header-height))] bg-background">
              <LightRays
                className="fixed inset-0 -z-10"
                color="rgba(120, 175, 255, 0.35)"
                palette={APP_RAY_PALETTE}
              />
              <Snowfall className="fixed inset-0 -z-10" />
              {children}
            </div>
          </div>

          {/* Most of the snow falls in front (owner 2026-12-07): over the cards,
              the header and the sidebar (z-40), under menus, dialogs and
              toasts (z-50). Outside the content panel, whose isolate would
              otherwise keep it under the sidebar. */}
          <Snowfall layer="front" className="fixed inset-0 z-[45]" />
          <SnowScrollTempo />

          {/* Outside the offset wrapper: the widget is fixed to the viewport, so
              it must not sit inside a node whose margin animates with the rail.
              Not mounted for a district admin: `askAssistant` answers NO_SCHOOL
              for a school-less account and `submitTicket` needs a school. */}
          {role !== "DISTRICT_ADMIN" ? (
            <AssistantWidget role={role} userId={userId} userName={userName} aiEnabled={aiEnabled} />
          ) : null}

          {trackTeacherPresence ? <TeacherPresenceHeartbeat /> : null}

          <SessionKeepAlive />

          {/* Last, after the page: a dialog portals out of this tree so its
              place here does not affect layout, but it does set tab order, and
              the notes should not sit between the nav and the page in it.
              `undefined` — a layout that has not been taught to pass the stamp —
              renders nothing, rather than announcing to everyone as if they had
              seen no release. */}
          {lastSeenReleaseVersion !== undefined ? (
            // `role` is the shell's own role, which is what an admin
            // impersonating a School Head reads as — and that shell is not
            // handed a stamp at all, so no note crosses a role boundary here.
            <ReleaseNotesModal lastSeenVersion={lastSeenReleaseVersion} role={role} />
          ) : null}
        </div>
      </NavPathProvider>
    </RoleShellContext.Provider>
  );
}
