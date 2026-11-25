import { PrefetchLink } from "@/components/nav/prefetch-link";
import {
  getAdminActivitySeries,
  getAdminRecentSchools,
} from "@/lib/dashboard/aggregates";
import { getLearnersSummary } from "@/lib/admin/management";
import { getAralLoadBySchool, type AralLoadRow } from "@/lib/dashboard/admin-bento";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  CellText,
} from "@/components/ui/table";
import { ResponsiveTable, StackedList, StackedRow } from "@/components/ui/responsive-table";
import { ADMIN_ROUTES } from "@/lib/routes/admin";
import { SCHOOL_HEAD_ROUTES } from "@/lib/routes/school-head";
import { Surface, SurfaceHeader, SurfaceBody } from "@/components/ui/surface";
import { Button } from "@/components/ui/button";
import { ChartCard } from "@/components/dashboard/chart-card";
import { EmptyState } from "@/components/dashboard/empty-state";
import {
  DashboardBarChart,
  StackedBarChart,
  DashboardLineChart,
} from "@/components/dashboard/lazy-charts";
import {
  School,
  ChevronRight,
  CalendarCheck,
  GraduationCap,
} from "lucide-react";

/**
 * The Super Admin dashboard sections that fetch on their own and stream
 * behind their own `<Suspense>`: enrollment and staffing, the two trend charts and the
 * recent-schools drill-down. The hero, stat row, attention rail and quick
 * actions live in `src/components/dashboard/admin/dashboard-body.tsx`.
 */

export async function AdminChartsSection() {
  let activity: Awaited<ReturnType<typeof getAdminActivitySeries>> | null =
    null;
  try {
    activity = await getAdminActivitySeries();
  } catch (err) {
    console.error("[AdminChartsSection] failed to load:", err);
  }

  const hasActivity = (activity?.activityByDay ?? []).some((d) => d.value > 0);
  const hasSchools = (activity?.schoolsTotal ?? 0) > 0;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <ChartCard
        title="School status"
        className="min-w-0 rounded-lg"
      >
        {!hasSchools ? (
          <EmptyState
            title="No data yet"
            description="Create a school to see status breakdown."
            actionHref={ADMIN_ROUTES.newSchool}
            actionLabel="New school"
            icon={School}
          />
        ) : (
          <DashboardBarChart data={activity!.schoolStatus} />
        )}
      </ChartCard>
      <ChartCard
        title="Attendance recorded (7 days)"
        className="min-w-0 rounded-lg"
      >
        {!hasActivity ? (
          <EmptyState
            title="No attendance this week"
            description="The trend appears once teachers record attendance."
            icon={CalendarCheck}
          />
        ) : (
          <DashboardLineChart
            data={activity!.activityByDay}
            color="hsl(var(--secondary))"
          />
        )}
      </ChartCard>
    </div>
  );
}

/** Axis label: "Grade 3" → "G3", "Kinder" → "K". Local: the charts module is client-only. */
function shortGradeLabel(label: string): string {
  if (label === "Kinder") return "K";
  const m = /^Grade (\d+)$/.exec(label);
  return m ? `G${m[1]}` : label;
}

/**
 * Learners by grade, and the schools carrying the most ARAL learners per
 * tutor. IP figures live on Management → IP Learners.
 */
export async function AdminLearnerMixSection() {
  const [aralLoad, summary] = await Promise.all([
    getAralLoadBySchool(5).catch((err) => {
      console.error("[AdminLearnerMixSection] failed to load ARAL load:", err);
      return [] as AralLoadRow[];
    }),
    getLearnersSummary().catch((err) => {
      console.error("[AdminLearnerMixSection] failed to load learners:", err);
      return null;
    }),
  ]);

  const grades = (summary?.byGrade ?? [])
    .filter((g) => g.grade !== "UNASSIGNED")
    .map((g) => ({ name: shortGradeLabel(g.label), aral: g.aral, other: g.count - g.aral }));

  return (
    <div className="flex min-w-0 flex-col gap-4">

      {/* One-up at xl, where the attention rail narrows this column; two-up
          again at 2xl once it is wide enough for a table beside a chart. */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
        <ChartCard
          title="Learners by grade"
          action={
            <Button asChild size="sm" variant="outline" className="lg:h-9">
              <PrefetchLink href={ADMIN_ROUTES.learners}>View all</PrefetchLink>
            </Button>
          }
          className="min-w-0 rounded-lg"
        >
          {grades.length === 0 ? (
            <EmptyState
              title="No learners yet"
              description="Appears once schools add learners."
              icon={GraduationCap}
            />
          ) : (
            <StackedBarChart
              data={grades}
              height={264}
              series={[
                { key: "other", label: "Non-ARAL", color: "hsl(222 80% 42%)" },
                { key: "aral", label: "ARAL", color: "hsl(var(--primary))" },
              ]}
            />
          )}
        </ChartCard>
        <ChartCard
          title="Most ARAL learners per tutor"
          action={
            <Button asChild size="sm" variant="outline" className="lg:h-9">
              <PrefetchLink href={ADMIN_ROUTES.aralTeachers}>Tutors</PrefetchLink>
            </Button>
          }
          className="min-w-0 rounded-lg"
          contentClassName="p-0 sm:p-2"
        >
          {aralLoad.length === 0 ? (
            <div className="p-5">
              <EmptyState
                title="No data yet"
                description="Appears once ARAL learners are assigned to approved tutors."
                icon={School}
              />
            </div>
          ) : (
            <ResponsiveTable
              table={
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>School</TableHead>
                      <TableHead numeric>Tutors</TableHead>
                      <TableHead numeric>ARAL learners</TableHead>
                      <TableHead numeric>Per tutor</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {aralLoad.map((s) => (
                      <TableRow key={s.schoolId}>
                        <TableCell className="max-w-56 font-medium">
                          <CellText>{s.name}</CellText>
                        </TableCell>
                        <TableCell numeric>{s.tutors.toLocaleString()}</TableCell>
                        <TableCell numeric>{s.learners.toLocaleString()}</TableCell>
                        <TableCell numeric>{s.perTutor.toFixed(1)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              }
              stacked={
                <StackedList aria-label="Most ARAL learners per tutor">
                  {aralLoad.map((s) => (
                    <StackedRow
                      key={s.schoolId}
                      title={s.name}
                      value={
                        <>
                          {s.perTutor.toFixed(1)}
                          <span className="ml-1 text-xs font-normal text-muted-foreground">
                            per tutor
                          </span>
                        </>
                      }
                      meta={
                        <span className="tabular-nums">
                          {s.learners.toLocaleString()} ARAL learners ·{" "}
                          {s.tutors.toLocaleString()} tutors
                        </span>
                      }
                    />
                  ))}
                </StackedList>
              }
            />
          )}
        </ChartCard>
      </div>
    </div>
  );
}

export async function AdminRecentSchoolsSection() {
  let recentSchools: Awaited<ReturnType<typeof getAdminRecentSchools>> = [];
  try {
    recentSchools = await getAdminRecentSchools();
  } catch (err) {
    console.error("[AdminRecentSchoolsSection] failed to load:", err);
  }

  return (
    <Surface as="section" className="rounded-lg">
      <SurfaceHeader className="flex-col gap-1 sm:flex-row sm:items-start">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
            <School className="size-5 text-primary" aria-hidden />
            Open a school as its School Head
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            The newest schools. Your first view of each is audited, once per 8 hours.
          </p>
        </div>
        <Button asChild size="sm" variant="outline" className="lg:h-9">
          <PrefetchLink href={ADMIN_ROUTES.schools}>All schools</PrefetchLink>
        </Button>
      </SurfaceHeader>
      <SurfaceBody className="p-3 sm:p-4">
        {recentSchools.length === 0 ? (
          <EmptyState
            title="No data yet"
            description="Create a school to enable drill-down."
            actionHref={ADMIN_ROUTES.newSchool}
            actionLabel="New school"
            icon={School}
            className="border-0 bg-transparent py-6"
          />
        ) : (
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {recentSchools.map((school) => (
              <li key={school.id} className="min-w-0">
                <PrefetchLink
                  href={`${SCHOOL_HEAD_ROUTES.dashboard}?schoolId=${school.id}`}
                  className="flex min-h-12 items-center gap-3 rounded-lg border border-border/70 px-3 py-2.5 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-foreground lg:truncate">
                      {school.name}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {school.schoolIdCode}
                      {!school.isActive ? " · Inactive" : ""}
                    </span>
                  </span>
                  <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                </PrefetchLink>
              </li>
            ))}
          </ul>
        )}
      </SurfaceBody>
    </Surface>
  );
}
