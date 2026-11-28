import type * as React from "react";
import { cn } from "@/lib/utils";
import { DashboardGlass } from "@/components/dashboard/dashboard-glass";
import { Surface } from "@/components/ui/surface";

/**
 * The one container every page sits in: the banner, the stat cards and the
 * list share a single glass panel (owner decision 2026-11-27, first seen on
 * Learners). Page shells (`AdminPage`, `SchoolHeadPage`, `AppShell framed`)
 * apply it, so a page does not add its own outer panel.
 *
 * No hooks, so it renders from server and client components alike.
 */
export function PageFrame({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <DashboardGlass>
      <Surface className={cn("page-frame liquid-glass min-w-0 rounded-2xl p-3 sm:p-4", className)}>{children}</Surface>
    </DashboardGlass>
  );
}
