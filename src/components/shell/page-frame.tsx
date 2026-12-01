import type * as React from "react";
import { cn } from "@/lib/utils";
import { DashboardGlass } from "@/components/dashboard/dashboard-glass";

/**
 * The wrapper every page sits in (`AdminPage`, `SchoolHeadPage`,
 * `AppShell framed`). It used to draw one big glass panel around the whole
 * page; since owner 2026-12-01 there is no outer panel. The page's own cards
 * are clear liquid glass instead, blurring one shared light ray (see
 * `.dashboard-glass` in globals.css).
 *
 * No hooks, so it renders from server and client components alike.
 */
export function PageFrame({ children, className }: { children: React.ReactNode; className?: string }) {
  return <DashboardGlass className={cn("min-w-0", className)}>{children}</DashboardGlass>;
}
