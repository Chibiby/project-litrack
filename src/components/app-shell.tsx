"use client";

import { AppSidebar } from "./app-sidebar";
import { useRoleShell } from "./role-shell";
import { NavPathProvider } from "@/components/nav/nav-path";
import { AppHeader } from "@/components/shell/app-header";
import { useSidebarExpanded } from "@/hooks/use-sidebar-expanded";
import { CONTENT_OFFSET_CLASS } from "@/lib/sidebar-layout";
import { APP_RAY_PALETTE, LightRays } from "@/components/ui/light-rays";
import { Snowfall } from "@/components/ui/snowfall";
import { SnowScrollTempo } from "@/components/ui/snow-scroll-tempo";
import { cn } from "@/lib/utils";
import { PageFrame } from "@/components/shell/page-frame";
import type { UserRole } from "@prisma/client";
import { PageBreadcrumb } from "@/components/shell/page-breadcrumb";

interface AppShellProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  role: UserRole;
  userName: string;
  schoolName?: string;
  grades?: { id: string; label: string; hasAral?: boolean }[];
  isSuperAdminView?: boolean;
  viewedSchoolName?: string;
  /** Suppresses the page title block — used by pages whose own header replaces it. */
  hideTitle?: boolean;
  /** Right-aligned controls on the title line. Ignored when `hideTitle` is set. */
  actions?: React.ReactNode;
  /** Puts the page's banner and content in one shared container (`PageFrame`). */
  framed?: boolean;
}

export function AppShell({
  title,
  subtitle,
  children,
  role,
  userName,
  schoolName,
  grades,
  isSuperAdminView,
  viewedSchoolName,
  hideTitle,
  actions,
  framed = false,
}: AppShellProps) {
  const body = framed ? <PageFrame>{children}</PageFrame> : children;
  const inRoleShell = useRoleShell();

  // Role layouts already mount sidebar + header chrome; page only supplies
  // the title block and main content.
  if (inRoleShell) {
    return (
      <main id="main-content" className="w-full p-4 pb-24 pt-1 lg:p-6 lg:pb-24 lg:pt-1">
        {!hideTitle ? (
          <PageTitleBlock title={title} subtitle={subtitle} actions={actions} />
        ) : null}
        {body}
      </main>
    );
  }

  return (
    <AppShellFallback
      title={title}
      subtitle={subtitle}
      role={role}
      userName={userName}
      schoolName={schoolName}
      grades={grades}
      isSuperAdminView={isSuperAdminView}
      viewedSchoolName={viewedSchoolName}
      hideTitle={hideTitle}
      actions={actions}
    >
      {children}
    </AppShellFallback>
  );
}

/** Title, optional subtitle, and optional right-aligned actions on the same line. */
function PageTitleBlock({
  title,
  subtitle,
  actions,
}: Pick<AppShellProps, "title" | "subtitle" | "actions">) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3 lg:mb-6">
      <div className="min-w-0 flex-1">
        <PageBreadcrumb current={title} />
        <h1 className="line-clamp-2 break-words text-xl font-bold tracking-tight text-foreground sm:text-2xl">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-0.5 text-sm text-muted-foreground lg:truncate">
            {subtitle}
          </p>
        ) : null}
      </div>
      {actions != null && (
        // Stacked full-width below `lg` (phone and tablet). Left to wrap, buttons
        // of unequal natural width break into a ragged staircase — and labels
        // like "End of terms reports" have no half-row to fit into.
        <div className="flex w-full flex-col items-stretch gap-2 lg:w-auto lg:flex-row lg:flex-wrap lg:items-center">
          {actions}
        </div>
      )}
    </div>
  );
}

/** Non–RoleShell path: owns sidebar expand state + matching content offset. */
function AppShellFallback({
  title,
  subtitle,
  children,
  role,
  userName,
  schoolName,
  grades,
  isSuperAdminView,
  viewedSchoolName,
  hideTitle,
  actions,
}: AppShellProps) {
  const { expanded, toggle, hydrated } = useSidebarExpanded();

  return (
    // Same pairing as RoleShell: the rail and the header both read the optimistic
    // nav path, so the provider has to sit above both of them.
    <NavPathProvider>
      <div className="relative isolate min-h-screen bg-background">
        {/* Same light-rays ground as RoleShell, under every page. */}
        <LightRays
          className="fixed inset-0 -z-10"
          color="rgba(120, 175, 255, 0.35)"
          palette={APP_RAY_PALETTE}
        />
        <Snowfall className="fixed inset-0 -z-10" />
        <AppSidebar
          role={role}
          userName={userName}
          schoolName={schoolName}
          grades={grades}
          isSuperAdminView={isSuperAdminView}
          viewedSchoolName={viewedSchoolName}
          expanded={expanded}
          transitionsEnabled={hydrated}
        />

        <div
          // Margin not animated, for the same reason as RoleShell: easing it
          // re-laid out every frosted card per frame and made the toggle lag.
          className={cn(
            expanded
              ? CONTENT_OFFSET_CLASS.expanded
              : CONTENT_OFFSET_CLASS.collapsed
          )}
        >
          <AppHeader
            role={role}
            grades={grades}
            expanded={expanded}
            onToggleSidebar={toggle}
          />

          <main id="main-content" className="w-full p-4 pb-24 pt-1 lg:p-6 lg:pb-24 lg:pt-1">
            {!hideTitle ? (
              <PageTitleBlock
                title={title}
                subtitle={subtitle}
                actions={actions}
              />
            ) : null}
            {children}
          </main>
        </div>
        {/* Most of the snow falls in front, over the sidebar too, as in RoleShell. */}
        <Snowfall layer="front" className="fixed inset-0 z-[45]" />
        <SnowScrollTempo />
      </div>
    </NavPathProvider>
  );
}
