import type { ReactNode } from "react";
import {
  BadgeCheck,
  CircleCheck,
  CircleX,
  Clock,
  FileWarning,
  MapPinOff,
  UserRoundCheck,
  type LucideIcon,
  ClipboardList,
  HandHelping,
  KeyRound,
  LogIn,
  Sparkles,
  UserX,
  UserRoundPen,
  Users,
} from "lucide-react";
import { StatCard, STAT_GRID } from "@/components/dashboard/teacher/stat-cards";
import { Surface } from "@/components/ui/surface";
import { DonutRing, StackedBarChart } from "@/components/dashboard/lazy-charts";
import { cn } from "@/lib/utils";
import { CountUp } from "@/components/ui/count-up";
import { PhoneFold } from "@/components/ui/phone-fold";
import type { AralTeachersSummary } from "@/lib/admin/aral-teachers";
import {
  ACTIVITY_RANGES,
  topAdminsWithOthers,
  type ActivityRange,
  type DistrictActivity,
} from "@/lib/admin/school-activity-shape";
import type { DistrictAdminActivity } from "@/lib/admin/school-activity";
import { ActivityRangePicker } from "./activity-range-picker";
import type {
  LearnersSummary,
  SchoolHeadActivity,
  TeachersSummary,
} from "@/lib/admin/management";

const n = (value: number) => value.toLocaleString();

/**
 * The card grid. What the figures cover (`scope`, e.g. "Whole division") is no
 * longer printed above the cards (owner decision 2026-11-26); it stays in the
 * section's accessible name for screen readers.
 */
export function SummaryGrid({
  scope,
  label,
  children,
}: {
  scope: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={`${label}: ${scope}`}>
      <div className={STAT_GRID}>
        {children}
      </div>
    </section>
  );
}

export function SummaryUnavailable({ what }: { what: string }) {
  return (
    <p className="text-sm text-muted-foreground">
      The {what} figures could not be loaded right now. The list below still works.
    </p>
  );
}

const card = { denseOnPhone: true } as const;

/** One small card in the stat group, styled like the dashboard's ARAL cards. */
export function GroupMiniCard({
  label,
  value,
  icon: Icon,
  accent = false,
}: {
  label: string;
  /** A count, or a ready-made figure such as "3 / 5" or "88.50". */
  value: number | string;
  icon: LucideIcon;
  accent?: boolean;
}) {
  return (
    <div
      className={cn(
        "@container/mini flex min-w-0 flex-col gap-1 rounded-lg border p-2.5 sm:gap-1.5 sm:p-3",
        "transition-transform duration-base ease-out hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        // A faint hairline: the glass edge is white and vanishes on a white card.
        accent ? "border-transparent bg-primary text-white dark:bg-blue-600" : "glass-card border-foreground/[0.08] dark:border-white/10"
      )}
    >
      <div className="flex min-w-0 items-start justify-between gap-1.5">
        <p className={cn("min-w-0 pt-1 text-2xs font-medium leading-tight sm:text-xs", accent ? "text-white/90" : "text-muted-foreground")}>
          {label}
        </p>
        <span
          aria-hidden
          className={cn(
            // A card too narrow for both keeps its label whole and drops the icon.
            "-mr-1 -mt-1 hidden size-6 shrink-0 items-center justify-center rounded-full @[7rem]/mini:flex sm:mr-0 sm:mt-0 sm:size-7",
            accent ? "bg-glass/20 text-white" : "bg-card text-muted-foreground shadow-sm"
          )}
        >
          <Icon className="size-3 sm:size-3.5" />
        </span>
      </div>
      <p className="text-lg font-bold tabular-nums tracking-tight sm:text-xl"><CountUp value={value} /></p>
      <NoTrend onAccent={accent} compact />
    </div>
  );
}

/**
 * Where the dashboard shows a "vs last week" chip. No daily history of these
 * teacher figures is stored yet, so there is nothing to compare against.
 */
export function NoTrend({ onAccent = false, compact = false }: { onAccent?: boolean; compact?: boolean }) {
  return (
    <p className={cn("text-xs max-sm:hidden", onAccent ? "text-white/80" : "text-muted-foreground", compact && "text-2xs leading-tight")}>
      No trend yet
    </p>
  );
}

/**
 * The teacher stat group, in the dashboard's "Enrolled learners" shape: active
 * teachers and tutors as the headline, then who they are — DepEd teachers,
 * the DepEd teachers who tutor ARAL, and Non-DepEd ARAL Volunteers.
 */
function TeacherStatGroup({ summary, scope }: { summary: TeachersSummary; scope: string }) {
  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-10">
      <div className="min-w-0 lg:col-span-6">
      <Surface
        as="section"
        aria-label={`Active teachers and tutors: ${scope}`}
        className="flex min-w-0 flex-col gap-2 p-4 sm:gap-4 sm:p-5"
      >
        <h2 className="pt-1 text-sm font-medium text-muted-foreground">Active teachers and tutors</h2>
        <div className="flex flex-col gap-2">
          <p className="text-3xl font-bold tabular-nums tracking-tight sm:text-[2.75rem]"><CountUp value={summary.activeTeachers} /></p>
          <NoTrend />
        </div>
        <div className="glass-card rounded-xl border border-foreground/[0.08] dark:border-white/10 p-2.5">
          <p className="px-1 pb-2 text-xs font-medium text-muted-foreground max-sm:sr-only">Breakdown</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <GroupMiniCard accent label="DepEd teachers" value={summary.depedTeachers} icon={BadgeCheck} />
            <GroupMiniCard label="All ARAL tutors" value={summary.allAralTutors} icon={Users} />
            <GroupMiniCard label="DepEd ARAL tutors" value={summary.depedAralTutors} icon={Sparkles} />
            <GroupMiniCard label="Non-DepEd ARAL volunteers" value={summary.aralVolunteers} icon={HandHelping} />
          </div>
        </div>
      </Surface>
      </div>
      <LearnerLoadCard summary={summary} scope={scope} />
    </div>
  );
}

/** Learners ÷ people, one decimal; null when there is nobody to divide by. */
function perHead(learners: number, people: number): number | null {
  return people > 0 ? Math.round((learners / people) * 10) / 10 : null;
}

const LOAD_COLORS = ["hsl(217 91% 56%)", "hsl(224 76% 40%)", "hsl(213 94% 78%)"] as const;

/**
 * Average learners per teacher or tutor: all enrolled learners over every
 * active teacher and tutor in the centre; around it, enrolled learners per
 * DepEd teacher, and ARAL learners per DepEd ARAL tutor and per Non-DepEd ARAL
 * volunteer. The ring's slices compare those three averages.
 */
function LearnerLoadCard({ summary, scope }: { summary: TeachersSummary; scope: string }) {
  const overall = perHead(summary.learners, summary.activeTeachers);
  const entries = [
    { name: "Per DepEd teacher", hint: "Enrolled learners", value: perHead(summary.learners, summary.depedTeachers) },
    { name: "Per DepEd ARAL tutor", hint: "ARAL learners", value: perHead(summary.aralLearnersOfDepedTutors, summary.depedAralTutors) },
    { name: "Per Non-DepEd ARAL volunteer", hint: "ARAL learners", value: perHead(summary.aralLearnersOfVolunteers, summary.aralVolunteers) },
  ].map((e, i) => ({ ...e, color: LOAD_COLORS[i] }));
  const ring = entries.filter((e) => e.value !== null && e.value > 0).map((e) => ({ name: e.name, value: e.value as number, color: e.color }));
  const fmt = (v: number | null) => (v === null ? "—" : v.toFixed(1));

  return (
    <Surface
      as="section"
      aria-label={`Average learners per teacher or tutor: ${scope}`}
      className="flex min-w-0 flex-col gap-2 p-4 sm:gap-4 sm:p-5 lg:col-span-4"
    >
      <PhoneFold
        label="Average learners per teacher or tutor"
        className="flex flex-1 flex-col gap-2 sm:gap-4"
        heading={<h2 className="pt-1 text-sm font-medium text-muted-foreground">Average learners per teacher or tutor</h2>}
      >
        <div className="flex flex-1 flex-col items-center gap-5 sm:flex-row sm:justify-center lg:flex-col xl:flex-row">
          <div className="relative shrink-0">
            {ring.length > 0 ? (
              <DonutRing data={ring} size={176} />
            ) : (
              <div aria-hidden className="size-44 rounded-full border-[1.75rem] border-muted" />
            )}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <p className="text-3xl font-bold tabular-nums tracking-tight">{fmt(overall)}</p>
              <p className="text-2xs text-muted-foreground">learners each</p>
            </div>
          </div>
          <ul className="w-full min-w-0 space-y-2.5 sm:max-w-64">
            {entries.map((e) => (
              <li key={e.name} className="flex min-w-0 items-center gap-2.5">
                <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: e.color }} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium">{e.name}</p>
                  <p className="text-2xs text-muted-foreground">{e.hint}</p>
                </div>
                <p className="text-sm font-semibold tabular-nums">{fmt(e.value)}</p>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-2xs text-muted-foreground">
          Centre: {n(summary.learners)} enrolled learners over {n(summary.activeTeachers)} active teachers and tutors.
        </p>
      </PhoneFold>
    </Surface>
  );
}

/**
 * The stat group's loading shape: the headline card with its breakdown cards
 * beside a chart card, at the same split the loaded group uses.
 */
export function StatGroupSkeleton({ variant }: { variant: "teachers" | "learners" }) {
  const teachers = variant === "teachers";
  const cards = teachers ? 4 : 2;
  return (
    <div
      aria-busy="true"
      aria-label="Loading figures"
      // The loaded teachers/schools group stands 327–340px tall at lg, the learners group 346px; the cards stretch to it.
      className={cn("grid min-w-0 gap-4", teachers ? "lg:min-h-[20.75rem] lg:grid-cols-10" : "lg:min-h-[21.625rem] lg:grid-cols-5")}
    >
      <div className={cn("flex min-w-0 flex-col gap-4 rounded-lg border bg-card p-4 sm:p-5", teachers ? "lg:col-span-6" : "lg:col-span-2")}>
        <div className="skeleton-shimmer h-4 w-36 rounded" />
        <div className="space-y-2">
          <div className="skeleton-shimmer h-10 w-44 rounded-md sm:h-12" />
          <div className="skeleton-shimmer h-3 w-20 rounded" />
        </div>
        <div className="rounded-xl border p-2.5">
          <div className="skeleton-shimmer mb-2 ml-1 h-3 w-16 rounded" />
          <div className={cn("grid grid-cols-2 gap-2", teachers && "sm:grid-cols-4")}>
            {Array.from({ length: cards }, (_, i) => (
              <div key={i} className="skeleton-shimmer h-[6.5rem] rounded-lg" />
            ))}
          </div>
        </div>
      </div>
      <div className={cn("flex min-w-0 flex-col gap-4 rounded-lg border bg-card p-4 sm:p-5", teachers ? "lg:col-span-4" : "lg:col-span-3")}>
        <div className="skeleton-shimmer h-4 w-48 rounded" />
        {teachers ? (
          <div className="flex flex-1 items-center justify-center gap-5">
            <div className="skeleton-shimmer size-44 shrink-0 rounded-full" />
            <div className="hidden w-full max-w-64 space-y-3 sm:block">
              {Array.from({ length: 3 }, (_, i) => (
                <div key={i} className="skeleton-shimmer h-7 rounded" />
              ))}
            </div>
          </div>
        ) : (
          <div className="flex h-[264px] items-end gap-2 px-2">
            {[30, 92, 84, 90, 88, 89, 87, 68, 64, 58, 45, 8, 6].map((h, i) => (
              <div key={i} className="skeleton-shimmer flex-1 rounded-t" style={{ height: `${h}%` }} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** Axis label: "Grade 3" → "G3", "Kinder" → "K" (the dashboard chart's labels). */
function shortGradeLabel(label: string): string {
  if (label === "Kinder") return "K";
  const m = /^Grade (\d+)$/.exec(label);
  return m ? `G${m[1]}` : label;
}

/**
 * The Learners page's stat group (owner decision 2026-11-27): all learners as
 * the headline, ARAL and IP learners as the two cards under it, at 2/5 of the
 * width. Beside it (3/5), the dashboard's Learners by grade chart, ARAL and
 * non-ARAL stacked per grade.
 */
export function LearnersStatGroup({
  summary,
  scope,
}: {
  summary: Pick<LearnersSummary, "totalLearners" | "aralLearners" | "ipLearners" | "byGrade">;
  scope: string;
}) {
  const grades = summary.byGrade
    .filter((g) => g.grade !== "UNASSIGNED")
    .map((g) => ({ name: shortGradeLabel(g.label), aral: g.aral, other: g.count - g.aral }));
  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-5">
      <div className="min-w-0 lg:col-span-2">
        <Surface
          as="section"
          aria-label={`All learners: ${scope}`}
          className="flex h-full min-w-0 flex-col gap-2 p-4 sm:gap-4 sm:p-5"
        >
          <h2 className="pt-1 text-sm font-medium text-muted-foreground">All learners</h2>
          <div className="flex flex-col gap-2">
            <p className="text-3xl font-bold tabular-nums tracking-tight sm:text-[2.75rem]"><CountUp value={summary.totalLearners} /></p>
            <NoTrend />
          </div>
          <div className="glass-card rounded-xl border border-foreground/[0.08] dark:border-white/10 p-2.5">
            <p className="px-1 pb-2 text-xs font-medium text-muted-foreground max-sm:sr-only">Breakdown</p>
            <div className="grid grid-cols-2 gap-2">
              <GroupMiniCard accent label="ARAL learners" value={summary.aralLearners} icon={Sparkles} />
              <GroupMiniCard label="IP learners" value={summary.ipLearners} icon={Users} />
            </div>
          </div>
        </Surface>
      </div>
      <Surface as="section" className="flex min-w-0 flex-col gap-2 p-4 sm:gap-4 sm:p-5 lg:col-span-3">
        <PhoneFold
          label="Learners by grade"
          className="flex flex-1 flex-col gap-2 sm:gap-4"
          heading={<h2 className="pt-1 text-sm font-medium text-muted-foreground">Learners by grade</h2>}
        >
          {grades.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Appears once schools add learners.</p>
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
        </PhoneFold>
      </Surface>
    </div>
  );
}

/** The old six-card grid was removed (owner decision 2026-11-26); the stat group replaces it. */
export function TeachersSummaryCards({ summary, scope }: { summary: TeachersSummary; scope: string }) {
  return <TeacherStatGroup summary={summary} scope={scope} />;
}

const SIGN_IN_COLORS = ["hsl(217 91% 56%)", "hsl(213 94% 78%)", "hsl(224 76% 40%)", "hsl(215 16% 82%)"] as const;

/**
 * The School Heads stat group (owner request 2026-11-27), in the Teachers
 * page's shape: active School Heads as the headline with four breakdown cards
 * (6/10), beside a ring of how long ago they last signed in (4/10).
 */
export function SchoolHeadsStatGroup({ activity, scope }: { activity: SchoolHeadActivity; scope: string }) {
  const { lastSignIn: ls } = activity;
  const slices = [
    { name: "Within 7 days", value: ls.within7Days },
    { name: "8 to 30 days ago", value: ls.days8To30 },
    { name: "Over 30 days ago", value: ls.over30Days },
    { name: "Never", value: ls.never },
  ].map((e, i) => ({ ...e, color: SIGN_IN_COLORS[i] }));
  const ring = slices.filter((e) => e.value > 0);
  const share = activity.active > 0 ? Math.round((activity.signedInThisMonth / activity.active) * 100) : null;

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-10">
      <div className="min-w-0 lg:col-span-6">
        <Surface
          as="section"
          aria-label={`Active School Heads: ${scope}`}
          className="flex min-w-0 flex-col gap-2 p-4 sm:gap-4 sm:p-5"
        >
          <h2 className="pt-1 text-sm font-medium text-muted-foreground">Active School Heads</h2>
          <div className="flex flex-col gap-2">
            <p className="text-3xl font-bold tabular-nums tracking-tight sm:text-[2.75rem]"><CountUp value={activity.active} /></p>
            <NoTrend />
          </div>
          <div className="glass-card rounded-xl border border-foreground/[0.08] dark:border-white/10 p-2.5">
            <p className="px-1 pb-2 text-xs font-medium text-muted-foreground max-sm:sr-only">Breakdown</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <GroupMiniCard accent label="Signed in this month" value={activity.signedInThisMonth} icon={LogIn} />
              <GroupMiniCard label="Changed default password" value={activity.ownPassword} icon={KeyRound} />
              <GroupMiniCard label="With a pending task" value={activity.withPendingTask} icon={ClipboardList} />
              <GroupMiniCard label="Profiling not done" value={activity.profileNotDone} icon={UserRoundPen} />
            </div>
          </div>
        </Surface>
      </div>
      <Surface
        as="section"
        aria-label={`Last sign-in: ${scope}`}
        className="flex min-w-0 flex-col gap-2 p-4 sm:gap-4 sm:p-5 lg:col-span-4"
      >
        <PhoneFold
          label="Last sign-in"
          className="flex flex-1 flex-col gap-2 sm:gap-4"
          heading={<h2 className="pt-1 text-sm font-medium text-muted-foreground">Last sign-in</h2>}
        >
          <div className="flex flex-1 flex-col items-center gap-5 sm:flex-row sm:justify-center lg:flex-col xl:flex-row">
            <div className="relative shrink-0">
              {ring.length > 0 ? (
                <DonutRing data={ring} size={176} />
              ) : (
                <div aria-hidden className="size-44 rounded-full border-[1.75rem] border-muted" />
              )}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <p className="text-3xl font-bold tabular-nums tracking-tight">{share === null ? "—" : `${share}%`}</p>
                <p className="text-2xs text-muted-foreground">this month</p>
              </div>
            </div>
            <ul className="w-full min-w-0 space-y-2.5 sm:max-w-64">
              {slices.map((e) => (
                <li key={e.name} className="flex min-w-0 items-center gap-2.5">
                  <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: e.color }} />
                  <p className="min-w-0 flex-1 truncate text-xs font-medium">{e.name}</p>
                  <p className="text-sm font-semibold tabular-nums">{n(e.value)}</p>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-2xs text-muted-foreground">
            Centre: active School Heads who signed in during the last 30 days.
          </p>
        </PhoneFold>
      </Surface>
    </div>
  );
}

export function AralTeachersSummaryCards({ summary, scope }: { summary: AralTeachersSummary; scope: string }) {
  return (
    <SummaryGrid scope={scope} label="ARAL tutor overview">
      <StatCard title="ARAL tutors" value={n(summary.teachers)} hint="Teachers handling ARAL learners" icon={HandHelping} tone="violet" {...card} />
      <StatCard title="Learners with an ARAL tutor" value={n(summary.learnersWithTeacher)} hint="ARAL learners" icon={Sparkles} tone="violet" {...card} />
      <StatCard
        title="Learners without an ARAL tutor"
        value={n(summary.learnersWithoutTeacher)}
        hint="Assign one from a learner's profile"
        icon={UserX}
        tone={summary.learnersWithoutTeacher > 0 ? "amber" : "neutral"}
        {...card}
      />
    </SummaryGrid>
  );
}


/** Ring slices for ranked entries: blues from strong to pale, then grey. */
const RANK_COLORS = [
  "hsl(217 91% 56%)",
  "hsl(224 76% 40%)",
  "hsl(213 94% 78%)",
  "hsl(199 89% 48%)",
  "hsl(230 60% 62%)",
  "hsl(206 70% 30%)",
  "hsl(190 70% 70%)",
  "hsl(215 16% 70%)",
] as const;

/** A ring of ranked entries beside its legend: the Schools and District Admins charts. */
export function RankedRingCard({
  title,
  action,
  entries,
  centre,
  centreLabel,
  footnote,
  format = n,
}: {
  title: string;
  action?: ReactNode;
  entries: { name: string; value: number; hint?: string }[];
  centre: string;
  centreLabel: string;
  footnote: string;
  format?: (value: number) => string;
}) {
  const slices = entries.map((e, i) => ({ ...e, color: RANK_COLORS[Math.min(i, RANK_COLORS.length - 1)] }));
  const ring = slices.filter((e) => e.value > 0);
  return (
    <Surface as="section" aria-label={title} className="flex min-w-0 flex-col p-4 sm:gap-4 sm:p-5 lg:col-span-4">
      {/* On a phone the chart starts folded: the list below is what the page is for. */}
      <PhoneFold
        label={title}
        className="flex flex-1 flex-col gap-4 max-sm:mt-3"
        heading={
          <>
            <h2 className="pt-1 text-sm font-medium text-muted-foreground">{title}</h2>
            {action}
          </>
        }
      >
      <div className="flex flex-1 flex-col items-center gap-5 sm:flex-row sm:justify-center lg:flex-col xl:flex-row">
        <div className="relative shrink-0">
          {ring.length > 0 ? (
            <DonutRing data={ring.map((e) => ({ name: e.name, value: e.value, color: e.color }))} size={176} />
          ) : (
            <div aria-hidden className="size-44 rounded-full border-[1.75rem] border-muted" />
          )}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <p className="text-3xl font-bold tabular-nums tracking-tight">{centre}</p>
            <p className="max-w-24 text-center text-2xs leading-tight text-muted-foreground">{centreLabel}</p>
          </div>
        </div>
        {slices.length > 0 ? (
          <ul className="w-full min-w-0 space-y-2 sm:max-w-64">
            {slices.map((e) => (
              <li key={e.name} className="flex min-w-0 items-center gap-2">
                <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: e.color }} />
                <p className="min-w-0 flex-1 truncate text-xs font-medium" title={e.hint ? `${e.name}, ${e.hint}` : e.name}>
                  {e.name}
                </p>
                {e.hint ? <p className="shrink-0 text-2xs tabular-nums text-muted-foreground">{e.hint}</p> : null}
                <p className="w-10 shrink-0 text-right text-sm font-semibold tabular-nums">{format(e.value)}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Nothing to chart yet.</p>
        )}
      </div>
      <p className="text-2xs text-muted-foreground">{footnote}</p>
      </PhoneFold>
    </Surface>
  );
}

export type SchoolsCompliance = { complete: number; noData: number; notUpdated: number; discrepancies: number };

/**
 * The Schools stat group (owner request 2026-11-27): every live school as the
 * headline, the dashboard's four data-compliance figures as the breakdown, and
 * active schools per district (numbered districts combined) over a range the
 * admin picks, 30 days by default.
 */
export function SchoolsStatGroup({
  total,
  compliance,
  districts,
  range,
}: {
  total: number;
  compliance: SchoolsCompliance;
  districts: DistrictActivity[];
  range: ActivityRange;
}) {
  const active = districts.reduce((sum, d) => sum + d.active, 0);
  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-10">
      <div className="min-w-0 lg:col-span-6">
        <Surface as="section" aria-label="Total schools" className="flex min-w-0 flex-col gap-2 p-4 sm:gap-4 sm:p-5 lg:h-full">
          <h2 className="pt-1 text-sm font-medium text-muted-foreground">Total schools</h2>
          <div className="flex flex-col gap-2">
            <p className="text-3xl font-bold tabular-nums tracking-tight sm:text-[2.75rem]"><CountUp value={total} /></p>
            <NoTrend />
          </div>
          <div className="glass-card rounded-xl border border-foreground/[0.08] p-2.5 dark:border-white/10">
            <p className="px-1 pb-2 text-xs font-medium text-muted-foreground">Data compliance</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <GroupMiniCard accent label="Complete data" value={compliance.complete} icon={CircleCheck} />
              <GroupMiniCard label="No data" value={compliance.noData} icon={Users} />
              <GroupMiniCard label="Not updated" value={compliance.notUpdated} icon={Clock} />
              <GroupMiniCard label="Discrepancies" value={compliance.discrepancies} icon={FileWarning} />
            </div>
          </div>
        </Surface>
      </div>
      <RankedRingCard
        title="Active schools by district"
        action={<ActivityRangePicker value={range} />}
        entries={districts.map((d) => ({ name: d.district, value: d.active, hint: `of ${n(d.schools)}` }))}
        centre={n(active)}
        centreLabel={`active, ${ACTIVITY_RANGES[range].toLowerCase()}`}
        footnote="Active: half or more of its accounts signed in, and half or more of its learners' data complete."
      />
    </div>
  );
}

/**
 * The District Admins stat group (owner request 2026-11-27): every District
 * Admin account as the headline, then active admins, admins with something on
 * their attention list and districts with no admin; beside it the five most
 * active admins by rating (70% their schools' activity, 30% their own sign-in
 * recency) and the rest as one "Others" entry.
 */
export function DistrictAdminsStatGroup({ activity }: { activity: DistrictAdminActivity }) {
  const { rated } = activity;
  const average = rated.length > 0 ? Math.round(rated.reduce((sum, a) => sum + a.rating, 0) / rated.length) : null;
  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-10">
      <div className="min-w-0 lg:col-span-6">
        <Surface as="section" aria-label="District Admin accounts" className="flex min-w-0 flex-col gap-2 p-4 sm:gap-4 sm:p-5 lg:h-full">
          <h2 className="pt-1 text-sm font-medium text-muted-foreground">District Admin accounts</h2>
          <div className="flex flex-col gap-2">
            <p className="text-3xl font-bold tabular-nums tracking-tight sm:text-[2.75rem]"><CountUp value={activity.total} /></p>
            <NoTrend />
          </div>
          <div className="glass-card rounded-xl border border-foreground/[0.08] p-2.5 dark:border-white/10">
            <p className="px-1 pb-2 text-xs font-medium text-muted-foreground max-sm:sr-only">Breakdown</p>
            <div className="grid grid-cols-3 gap-2">
              <GroupMiniCard accent label="Active District Admins" value={activity.active} icon={UserRoundCheck} />
              <GroupMiniCard label="With a pending task" value={activity.withPendingTask} icon={ClipboardList} />
              <GroupMiniCard label="Districts without an admin" value={activity.districtsWithoutAdmin} icon={MapPinOff} />
            </div>
          </div>
        </Surface>
      </div>
      <RankedRingCard
        title="Most active District Admins"
        entries={topAdminsWithOthers(rated)}
        centre={average === null ? "—" : `${average}%`}
        centreLabel="average rating"
        format={(value) => `${value}%`}
        footnote="Rating: 70% the share of their schools active in the last 30 days, 30% how recently they signed in."
      />
    </div>
  );
}


/**
 * Transfers headline (owner request 2026-11-27): the total beside a Breakdown
 * of Waiting, Accepted and Declined, side by side from `sm` up.
 */
export function TransferTotalsCard({
  total,
  pending,
  accepted,
  declined,
}: {
  total: number;
  pending: number;
  accepted: number;
  declined: number;
}) {
  return (
    <Surface as="section" aria-label="Transfers" className="flex min-w-0 flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
      <div className="flex min-w-0 shrink-0 flex-col gap-1 sm:w-48">
        <h2 className="pt-1 text-sm font-medium text-muted-foreground">Total transfers</h2>
        <p className="text-3xl font-bold tabular-nums tracking-tight sm:text-[2.75rem]"><CountUp value={total} /></p>
        <NoTrend />
      </div>
      <div className="glass-card min-w-0 flex-1 rounded-xl border border-foreground/[0.08] p-2.5 dark:border-white/10">
        <p className="px-1 pb-2 text-xs font-medium text-muted-foreground max-sm:sr-only">Breakdown</p>
        <div className="grid grid-cols-3 gap-2">
          <GroupMiniCard accent label="Waiting" value={pending} icon={Clock} />
          <GroupMiniCard label="Accepted" value={accepted} icon={CircleCheck} />
          <GroupMiniCard label="Declined" value={declined} icon={CircleX} />
        </div>
      </div>
    </Surface>
  );
}
