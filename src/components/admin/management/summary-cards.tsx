import type { ReactNode } from "react";
import {
  CircleCheck,
  CircleX,
  Clock,
  HandHelping,
  KeyRound,
  Layers,
  LogIn,
  MapPinned,
  School,
  Shuffle,
  Sparkles,
  UserX,
  Users,
} from "lucide-react";
import { StatCard, STAT_GRID } from "@/components/dashboard/teacher/stat-cards";
import { Surface } from "@/components/ui/surface";
import type { AralTeachersSummary } from "@/lib/admin/aral-teachers";
import type {
  DistrictAdminsSummary,
  SchoolHeadsSummary,
  SchoolsSummary,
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

/**
 * An empty stat group in the dashboard's "Enrolled learners" shape: a header,
 * a headline-figure slot, an action row, and an inner group of three cards.
 * A placeholder (owner request 2026-11-26) for the teacher stat cards to be
 * arranged into; every slot is empty on purpose.
 */
function TeacherStatGroupPlaceholder() {
  const slot = "rounded-lg border border-dashed border-border/80";
  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      <Surface as="section" aria-label="Teacher stat group" data-placeholder className="flex min-w-0 flex-col gap-4 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className={`h-6 w-32 ${slot}`} />
          <div className={`h-8 w-36 rounded-full ${slot}`} />
        </div>
        <div className={`h-14 w-52 ${slot}`} />
        <div className="flex gap-3">
          <div className={`h-9 min-w-28 max-w-44 flex-1 rounded-full ${slot}`} />
          <div className={`h-9 min-w-28 max-w-44 flex-1 rounded-full ${slot}`} />
        </div>
        <div className="glass-card rounded-xl border p-2.5 shadow-card">
          <div className={`mx-1 mb-2 h-4 w-16 ${slot}`} />
          <div className="grid grid-cols-3 gap-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className={`min-h-24 ${slot}`} />
            ))}
          </div>
        </div>
      </Surface>
    </div>
  );
}

export function TeachersSummaryCards({ summary, scope }: { summary: TeachersSummary; scope: string }) {
  return (
    <div className="space-y-4">
      <TeacherStatGroupPlaceholder />
      <SummaryGrid scope={scope} label="Teacher overview">
      {/* Same figure and words as the dashboard's Teachers card. */}
      <StatCard title="Active teachers" value={n(summary.activeTeachers)} hint="Active teaching accounts" icon={CircleCheck} tone="emerald" {...card} />
      <StatCard
        title="Pending approval"
        value={n(summary.pendingApproval)}
        hint="Waiting on their School Head"
        icon={Clock}
        tone={summary.pendingApproval > 0 ? "amber" : "neutral"}
        {...card}
      />
      <StatCard title="Inactive" value={n(summary.inactive)} hint="Approved, switched off" icon={CircleX} tone="neutral" {...card} />
      <StatCard title="Multi-advisory" value={n(summary.multiAdvisory)} hint="Advise more than one section" icon={Layers} tone="primary" {...card} />
      <StatCard title="Floating" value={n(summary.floating)} hint="No advisory section" icon={Shuffle} tone="neutral" {...card} />
      <StatCard title="All accounts" value={n(summary.total)} hint="Includes pending and switched off" icon={Users} tone="primary" {...card} />
      </SummaryGrid>
    </div>
  );
}

export function SchoolHeadsSummaryCards({
  summary,
  scope,
}: {
  summary: SchoolHeadsSummary;
  scope: string;
}) {
  return (
    <SummaryGrid scope={scope} label="School Head overview">
      <StatCard title="School Heads" value={n(summary.total)} hint="Sign-in accounts" icon={Users} tone="primary" {...card} />
      <StatCard title="Active" value={n(summary.active)} hint="Can sign in" icon={CircleCheck} tone="emerald" {...card} />
      <StatCard title="Inactive" value={n(summary.inactive)} hint="Switched off" icon={CircleX} tone="neutral" {...card} />
      <StatCard
        title="On a reset password"
        value={n(summary.mustChangePassword)}
        hint="Must choose a new one"
        icon={KeyRound}
        tone={summary.mustChangePassword > 0 ? "amber" : "neutral"}
        {...card}
      />
      <StatCard title="Never signed in" value={n(summary.neverSignedIn)} hint="No sign-in recorded" icon={LogIn} tone="neutral" {...card} />
      <StatCard
        title="Schools without a head"
        value={n(summary.schoolsWithoutHead)}
        hint="No School Head account"
        icon={School}
        tone={summary.schoolsWithoutHead > 0 ? "amber" : "neutral"}
        {...card}
      />
    </SummaryGrid>
  );
}

export function DistrictAdminsSummaryCards({
  summary,
  scope,
}: {
  summary: DistrictAdminsSummary;
  scope: string;
}) {
  const hidden = summary.districtsWithoutAdmin - summary.uncoveredDistricts.length;
  return (
    <div className="space-y-3">
      <SummaryGrid scope={scope} label="District admin overview">
        <StatCard title="District admins" value={n(summary.total)} hint="Every live account" icon={Users} tone="primary" {...card} />
        <StatCard title="Active" value={n(summary.active)} hint="Can sign in" icon={CircleCheck} tone="emerald" {...card} />
        <StatCard title="Inactive" value={n(summary.inactive)} hint="Switched off" icon={CircleX} tone="neutral" {...card} />
        <StatCard
          title="Districts covered"
          value={`${n(summary.districtsCovered)} of ${n(summary.districtsTotal)}`}
          hint="Have an active district admin"
          icon={MapPinned}
          tone="emerald"
          {...card}
        />
        <StatCard
          title="Without an admin"
          value={n(summary.districtsWithoutAdmin)}
          hint="Districts nobody oversees"
          icon={MapPinned}
          tone={summary.districtsWithoutAdmin > 0 ? "amber" : "neutral"}
          {...card}
        />
      </SummaryGrid>
      {summary.uncoveredDistricts.length > 0 ? (
        <Surface as="section" aria-label="Districts without a district admin" className="rounded-lg p-3 sm:p-4">
          <h2 className="text-sm font-semibold">Districts without an active district admin</h2>
          <ul className="mt-2 flex flex-wrap gap-2">
            {summary.uncoveredDistricts.map((district) => (
              <li
                key={district}
                className="rounded-full border border-warning-200 bg-warning-50 px-2.5 py-1 text-xs text-warning-900 dark:border-warning-900/60 dark:bg-warning-950/30 dark:text-warning-200"
              >
                {district}
              </li>
            ))}
          </ul>
          {hidden > 0 ? (
            <p className="mt-2 text-xs text-muted-foreground">
              and {n(hidden)} more. Filter by district to check one.
            </p>
          ) : null}
        </Surface>
      ) : null}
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

export function SchoolsSummaryCards({ summary, scope }: { summary: SchoolsSummary; scope: string }) {
  return (
    <SummaryGrid scope={scope} label="School overview">
      <StatCard title="Schools" value={n(summary.total)} hint="Registered, not removed" icon={School} tone="primary" {...card} />
      <StatCard title="Active" value={n(summary.active)} hint="Open for sign-in" icon={CircleCheck} tone="emerald" {...card} />
      <StatCard title="Inactive" value={n(summary.inactive)} hint="Switched off" icon={CircleX} tone="neutral" {...card} />
      <StatCard title="Districts" value={n(summary.districtCount)} hint="With at least one school" icon={MapPinned} tone="primary" {...card} />
      <StatCard
        title="No district"
        value={n(summary.noDistrict)}
        hint="District not recorded"
        icon={MapPinned}
        tone={summary.noDistrict > 0 ? "amber" : "neutral"}
        {...card}
      />
    </SummaryGrid>
  );
}
