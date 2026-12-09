"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

function ChartPlaceholder({ height = 220 }: { height?: number | string }) {
  return (
    <Skeleton className="w-full rounded-lg" style={{ height }} aria-hidden />
  );
}

/** Code-split recharts so dashboard shells do not pay for it up front. */
export const DashboardBarChart = dynamic(
  () =>
    import("@/legacy/components/dashboard/simple-charts").then(
      (m) => m.DashboardBarChart
    ),
  { ssr: false, loading: () => <ChartPlaceholder /> }
);

export const GradeLevelBarChart = dynamic(
  () =>
    import("@/legacy/components/dashboard/simple-charts").then(
      (m) => m.GradeLevelBarChart
    ),
  { ssr: false, loading: () => <ChartPlaceholder height="100%" /> }
);

export const DashboardPieChart = dynamic(
  () =>
    import("@/legacy/components/dashboard/simple-charts").then(
      (m) => m.DashboardPieChart
    ),
  { ssr: false, loading: () => <ChartPlaceholder height={260} /> }
);

export const DashboardLineChart = dynamic(
  () =>
    import("@/legacy/components/dashboard/simple-charts").then(
      (m) => m.DashboardLineChart
    ),
  { ssr: false, loading: () => <ChartPlaceholder /> }
);
