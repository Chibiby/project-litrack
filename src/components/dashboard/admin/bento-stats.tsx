import Link from "next/link";
import {
  Minus,
  CircleCheck,
  Clock,
  FileWarning,
  School,
  TrendingDown,
  TrendingUp,
  Scale,
  Settings2,
  Sparkles,
  UserRoundCheck,
  type LucideIcon,
} from "lucide-react";
import { Surface } from "@/components/ui/surface";
import { Button } from "@/components/ui/button";
import { CountUp, type IntroStage } from "@/components/ui/count-up";
import { IntroBar } from "@/components/ui/intro-bar";
import { IntroFade } from "@/components/ui/intro-fade";
import { DIVISION_DASHBOARD_LINKS, type AdminDashboardLinks } from "@/lib/dashboard/admin-links";
import type { GrowthChip } from "@/lib/dashboard/admin-bento-shape";
import type { AdminBento } from "@/lib/dashboard/admin-bento";
import { cn } from "@/lib/utils";
import { EnrolledExportButton, SchoolYearPicker } from "./bento-controls";

/**
 * The Super Admin dashboard's headline figures, laid out as a bento: one
 * enrolled-learners box (with the School Year picker, View and Export, and
 * three ARAL figures inside it) beside a 2×2 of compliance tiles. Every
 * figure carries a "vs last week" chip from the daily snapshot
 * (`src/lib/dashboard/admin-bento.ts`).
 */
export function AdminBentoStats({
  bento,
  links = DIVISION_DASHBOARD_LINKS,
}: {
  bento: AdminBento;
  /** Which portal the cards open (Division or District Admin). */
  links?: AdminDashboardLinks;
}) {
  const { counts, chips, schoolYear, isCurrent } = bento;
  const perTutor = bento.learnersPerTutor;
  // What a figure without a chip says instead.
  // The snapshot starts with this release, so the first week has no chips.
  const noChip = isCurrent ? "No trend yet" : schoolYear ? `End of S.Y. ${schoolYear}` : "";
  const complianceHref = (flag: string) =>
    `${links.summaryFacet("compliance")}?flag=${flag}`;

  // The enrolled box and the progress chart split the row evenly, as on the
  // teacher dashboard (owner 2026-12-07).
  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      <IntroFade stage={1}>
      <Surface as="section" aria-labelledby="bento-enrolled" className="flex min-w-0 flex-col gap-4 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 id="bento-enrolled" className="pt-1 text-base font-semibold tracking-tight">
            Enrolled learners
          </h2>
          {schoolYear ? (
            <SchoolYearPicker value={schoolYear} options={bento.schoolYearOptions} />
          ) : null}
        </div>

        <div className="flex flex-col gap-2">
          <Figure value={counts.enrolledLearners} className="text-4xl sm:text-[2.75rem]" />
          <ChipLine chip={chips.enrolledLearners} fallback={noChip} />
        </div>

        <div className="flex gap-3">
          <Button
            asChild
            className="min-w-28 max-w-44 flex-1 rounded-full shadow-sm"
          >
            <Link href={links.learners}>
              <Settings2 aria-hidden />
              Manage
            </Link>
          </Button>
          {schoolYear ? <EnrolledExportButton schoolYear={schoolYear} /> : null}
        </div>

        <div className="glass-card rounded-xl border p-2.5 shadow-card">
          <p className="px-1 pb-3.5 text-xs font-medium text-muted-foreground">ARAL</p>
          <div className="grid grid-cols-3 gap-2">
            <MiniCard
              accent
              label="ARAL learners"
              icon={Sparkles}
              value={counts.aralLearners}
              chip={chips.aralLearners}
              fallback={noChip}
            />
            <MiniCard
              label="ARAL tutors"
              icon={UserRoundCheck}
              value={counts.aralTutors}
              chip={chips.aralTutors}
              fallback={noChip}
            />
            <MiniCard
              label="Learners per tutor"
              icon={Scale}
              value={perTutor}
              decimals
              chip={chips.learnersPerTutor}
              fallback={noChip}
            />
          </div>
        </div>
      </Surface>
      </IntroFade>

      {/* Each row fades in on its own (ComplianceRow's IntroFade). */}
      <ProgressChart label="Data compliance">
        <ComplianceRow
          title="Complete data"
          icon={CircleCheck}
          tone="primary"
          value={counts.completeDataSchools}
          total={bento.checkedSchools}
          chip={chips.completeDataSchools}
          fallback={noChip}
          href={links.summaryFacet("full-compliance")}
        />
        <ComplianceRow
          title="Active schools"
          icon={School}
          tone="success"
          value={bento.schools.active}
          total={bento.schools.live}
          fallback={inactiveLine(bento.schools.live - bento.schools.active)}
          href={links.schools}
        />
        <ComplianceRow
          title="Not updated"
          icon={Clock}
          tone="warning"
          value={counts.notUpdatedSchools}
          total={bento.checkedSchools}
          chip={chips.notUpdatedSchools}
          fallback={noChip}
          href={complianceHref("NOT_UPDATED")}
        />
        <ComplianceRow
          title="Discrepancies"
          icon={FileWarning}
          tone="warning"
          value={counts.discrepancySchools}
          total={bento.checkedSchools}
          chip={chips.discrepancySchools}
          fallback={noChip}
          href={complianceHref("DISCREPANCIES")}
        />
      </ProgressChart>
    </div>
  );
}

export function Figure({
  value,
  decimals = false,
  className,
  stage = 1,
}: {
  value: number | null;
  decimals?: boolean;
  className?: string;
  /** Intro stage after the greeting: 1 the enrolled box, 2 the compliance rows. */
  stage?: IntroStage;
}) {
  return (
    <p className={cn("font-bold tabular-nums tracking-tight", className)}>
      {value === null ? (
        <>
          <span aria-hidden>—</span>
          <span className="sr-only">No data</span>
        </>
      ) : (
        <CountUp value={decimals ? value.toFixed(1) : value} stage={stage} />
      )}
    </p>
  );
}

const CHIP_TONE: Record<GrowthChip["tone"], string> = {
  good: "bg-blue-500/12 text-blue-700 dark:text-blue-300",
  bad: "bg-danger-500/12 text-danger-strong",
  neutral: "bg-muted text-muted-foreground",
};

/** The jagged trend arrows (owner 2026-12-03). */
const CHIP_ICON: Record<GrowthChip["direction"], LucideIcon> = {
  up: TrendingUp,
  down: TrendingDown,
  flat: Minus,
};

/** The sign before the amount: "+12.5%", "−3". */
const CHIP_SIGN: Record<GrowthChip["direction"], string> = {
  up: "+",
  down: "−",
  flat: "",
};

const DIRECTION_WORD: Record<GrowthChip["direction"], string> = {
  up: "Up",
  down: "Down",
  flat: "No change,",
};

/**
 * The growth chip ("+12.5%" with a jagged arrow) and "since last week", or a
 * muted line when there is no chip.
 */
export function ChipLine({
  chip,
  fallback,
  onAccent = false,
  compact = false,
}: {
  chip?: GrowthChip;
  fallback: string;
  onAccent?: boolean;
  compact?: boolean;
}) {
  const muted = onAccent ? "text-white/80" : "text-muted-foreground";
  if (!chip) {
    return <p className={cn("text-xs", muted, compact && "text-2xs leading-tight")}>{fallback}</p>;
  }
  const Icon = CHIP_ICON[chip.direction];
  return (
    <p className={cn("flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs", muted, compact && "text-2xs")}>
      <span
        className={cn(
          "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-semibold tabular-nums",
          onAccent ? "bg-glass/20 text-white" : CHIP_TONE[chip.tone]
        )}
      >
        <Icon aria-hidden className="size-3" />
        <span className="sr-only">{DIRECTION_WORD[chip.direction]} </span>
        <span aria-hidden>{CHIP_SIGN[chip.direction]}</span>
        {chip.amount}
      </span>
      <span>since last week</span>
    </p>
  );
}

export function MiniCard({
  label,
  icon: Icon,
  value,
  decimals,
  chip,
  fallback,
  accent = false,
}: {
  label: string;
  icon: LucideIcon;
  value: number | null;
  decimals?: boolean;
  chip?: GrowthChip;
  fallback: string;
  /** Filled blue, like the Complete data tile. */
  accent?: boolean;
}) {
  return (
    <IntroFade stage={1}>
    <div
      className={cn(
        "flex min-w-0 flex-col gap-1.5 rounded-lg border p-2.5 sm:p-3",
        // Same hover as Tile: a small lift and a deeper shadow.
        "transition-[transform,box-shadow] duration-base ease-out hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        // Liquid glass, like the card around it (owner 2026-12-03); the ARAL tile stays solid blue.
        accent
          ? "border-transparent bg-primary text-white shadow-sm hover:shadow-md dark:bg-blue-600"
          : "liquid-tile"
      )}
    >
      {/* Same header as Tile: label left, round icon top right. */}
      <div className="flex min-w-0 items-start justify-between gap-1.5">
        <p
          className={cn(
            "min-w-0 pt-1 text-2xs font-medium leading-tight sm:text-xs",
            accent ? "text-white/90" : "text-muted-foreground"
          )}
        >
          {label}
        </p>
        <span
          aria-hidden
          className={cn(
            "-mr-1 -mt-1 flex size-6 shrink-0 items-center justify-center rounded-full sm:mr-0 sm:mt-0 sm:size-7",
            accent ? "bg-glass/20 text-white" : "icon-glass text-muted-foreground"
          )}
        >
          <Icon className="size-3 sm:size-3.5" />
        </span>
      </div>
      <Figure value={value} decimals={decimals} className="text-lg sm:text-xl" />
      <div className="mt-auto">
        <ChipLine chip={chip} fallback={value === null ? "Not recorded" : fallback} onAccent={accent} compact />
      </div>
    </div>
    </IntroFade>
  );
}

export type RowTone = "primary" | "success" | "warning";

const ROW_TONE: Record<RowTone, { icon: string; bar: string }> = {
  primary: { icon: "bg-primary text-white dark:bg-blue-600", bar: "bg-primary dark:bg-blue-500" },
  // Blue, not green (owner 2026-12-07): the console keeps to its blue family.
  success: { icon: "bg-blue-500/15 text-blue-700 dark:text-blue-300", bar: "bg-blue-500" },
  warning: { icon: "bg-warning-500/15 text-warning-strong", bar: "bg-warning-500" },
};

/**
 * The Active schools row's second line: the 30-day window and how many live
 * schools miss the rule (or are switched off).
 */
function inactiveLine(inactive: number): string {
  if (inactive <= 0) return "Last 30 days · all active";
  return `Last 30 days · ${inactive.toLocaleString("en-US")} not active`;
}

/** Share of `total`, as a whole percent clamped to 0–100; null when there is no whole. */
function sharePercent(value: number | null, total: number | null): number | null {
  if (value === null || total === null || total <= 0) return null;
  return Math.min(100, Math.max(0, Math.round((value / total) * 100)));
}

/**
 * The "Progress chart" card (owner 2026-12-03): a titled panel of four
 * `ComplianceRow` lines, one column. Each row fades in on its own (its
 * IntroFade), so the card's frame and title stay on screen.
 */
export function ProgressChart({
  label,
  children,
}: {
  /** What the four figures are about, for screen readers. */
  label: string;
  children: React.ReactNode;
}) {
  return (
    // Same padding and title as the Enrolled learners box beside it. The title
    // waits for its turn like every card's (IntroFade); each row has its own.
    <IntroFade stage={1}>
      <Surface as="section" aria-label={label} className="flex min-w-0 flex-col gap-3 p-4 sm:p-5">
        <h2 className="pt-1 text-base font-semibold tracking-tight">Progress chart</h2>
        <div className="flex flex-1 flex-col gap-2">{children}</div>
      </Surface>
    </IntroFade>
  );
}

/**
 * One compliance figure as a row: icon and title, the count on the right, the
 * growth chip, and a progress line showing its share of the schools checked.
 */
export function ComplianceRow({
  title,
  icon: Icon,
  tone,
  value,
  total,
  chip,
  fallback,
  href,
  unit = "schools",
}: {
  title: string;
  icon: LucideIcon;
  tone: RowTone;
  value: number | null;
  /** Schools checked; null hides the share and leaves the line empty. */
  total: number | null;
  chip?: GrowthChip;
  fallback: string;
  /** Where the row goes; without one the row is a plain tile (placeholders). */
  href?: string;
  /** What the total counts, for screen readers. */
  unit?: string;
}) {
  const percent = sharePercent(value, total);
  const colors = ROW_TONE[tone];
  const frame = cn(
        // Same frame as the ARAL mini cards: glass, hairline border, small shadow.
        // Liquid glass, like the card around it (owner 2026-12-03).
        "liquid-tile group flex min-w-0 flex-1 flex-col justify-center gap-2 rounded-xl px-3.5 py-3 text-foreground sm:px-4",
        "duration-base ease-out hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      );
  const content = (
    <>
      <div className="flex min-w-0 items-center gap-3">
        <span
          aria-hidden
          className={cn("flex size-8 shrink-0 items-center justify-center rounded-full", colors.icon)}
        >
          <Icon className="size-4" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-sm font-medium">{title}</span>
          <ChipLine chip={chip} fallback={value === null ? "Not recorded" : fallback} compact />
        </div>
        <div className="flex shrink-0 flex-col items-end">
          <Figure value={value} stage={2} className="text-2xl leading-none" />
          {/* The share shows only as the progress line (owner 2026-11-29);
              screen readers still hear it. */}
          {percent !== null ? (
            <span className="sr-only">
              {percent}% of {total!.toLocaleString("en-US")} {unit}
            </span>
          ) : null}
        </div>
      </div>
      <div aria-hidden className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        {/* Grows from 0 beside its count on the first view after a refresh or sign-in. */}
        <IntroBar percent={percent ?? 0} className={colors.bar} stage={2} />
      </div>
    </>
  );
  return (
    <IntroFade stage={2}>
      {href ? (
        <Link href={href} className={frame}>
          {content}
        </Link>
      ) : (
        <div className={frame}>{content}</div>
      )}
    </IntroFade>
  );
}
