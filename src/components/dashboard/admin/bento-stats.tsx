import Link from "next/link";
import {
  Minus,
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
import { IntroRing } from "@/components/ui/intro-ring";
import { IntroFade } from "@/components/ui/intro-fade";
import { ADMIN_ROUTES } from "@/lib/routes/admin";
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
export function AdminBentoStats({ bento }: { bento: AdminBento }) {
  const { counts, chips, schoolYear, isCurrent } = bento;
  const perTutor = bento.learnersPerTutor;
  // What a figure without a chip says instead.
  // The snapshot starts with this release, so the first week has no chips.
  const noChip = isCurrent ? "No trend yet" : schoolYear ? `End of S.Y. ${schoolYear}` : "";
  const complianceHref = (flag: string) =>
    `${ADMIN_ROUTES.divisionSummaryFacet("compliance")}?flag=${flag}`;

  // The enrolled box takes the wider share; the compliance rows are compact
  // enough for a third (owner 2026-11-29).
  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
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
            <Link href={ADMIN_ROUTES.learners}>
              <Settings2 aria-hidden />
              Manage
            </Link>
          </Button>
          {schoolYear ? <EnrolledExportButton schoolYear={schoolYear} /> : null}
        </div>

        <div className="glass-card rounded-xl border p-2.5 shadow-card">
          <p className="px-1 pb-2 text-xs font-medium text-muted-foreground">ARAL</p>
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

      {/* Each cell fades in on its own (ProgressRadial's IntroFade). */}
      <ProgressChart label="Data compliance">
        <ProgressRadial
          title="Complete data"
          tone="primary"
          value={counts.completeDataSchools}
          total={bento.checkedSchools}
          chip={chips.completeDataSchools}
          fallback={noChip}
          href={ADMIN_ROUTES.divisionSummaryFacet("full-compliance")}
        />
        <ProgressRadial
          title="Active schools"
          tone="success"
          value={bento.schools.active}
          total={bento.schools.live}
          fallback={inactiveLine(bento.schools.live - bento.schools.active)}
          href={ADMIN_ROUTES.schools}
        />
        <ProgressRadial
          title="Not updated"
          tone="warning"
          value={counts.notUpdatedSchools}
          total={bento.checkedSchools}
          chip={chips.notUpdatedSchools}
          fallback={noChip}
          href={complianceHref("NOT_UPDATED")}
        />
        <ProgressRadial
          title="Discrepancies"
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
  good: "bg-success-500/12 text-success-strong",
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
        "flex min-w-0 flex-col gap-1.5 rounded-lg border p-2.5 shadow-sm sm:p-3",
        // Same hover as Tile: a small lift and a deeper shadow.
        "transition-[transform,box-shadow] duration-base ease-out hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        accent ? "border-transparent bg-primary text-white dark:bg-blue-600" : "glass-card"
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
            accent ? "bg-glass/20 text-white" : "bg-card text-muted-foreground shadow-sm"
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

const ROW_TONE: Record<RowTone, { icon: string; ring: string }> = {
  primary: {
    icon: "bg-primary text-white dark:bg-blue-600",
    ring: "[&_.recharts-radial-bar-sector]:fill-primary dark:[&_.recharts-radial-bar-sector]:fill-blue-500",
  },
  success: {
    icon: "bg-success-500/15 text-success-strong",
    ring: "[&_.recharts-radial-bar-sector]:fill-success-500",
  },
  warning: {
    icon: "bg-warning-500/15 text-warning-strong",
    ring: "[&_.recharts-radial-bar-sector]:fill-warning-500",
  },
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
 * The "Progress chart" card (owner 2026-12-03): a titled panel holding a 2×2
 * grid of `ProgressRadial` cells. Each cell fades in on its own (its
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
    // Same padding and title as the Enrolled learners box beside it. Beside
    // it (lg and up) the card takes that box's height and adds none of its
    // own (h-0 + min-h-full), so the Enrolled learners content sets the row
    // (owner 2026-12-03) and the rings shrink to fit the two rows.
    <Surface
      as="section"
      aria-label={label}
      className="flex min-w-0 flex-col gap-3 p-4 sm:p-5 lg:h-0 lg:min-h-full"
    >
      <h2 className="pt-1 text-base font-semibold tracking-tight">Progress chart</h2>
      <div className="grid min-h-0 flex-1 auto-rows-fr grid-cols-2 gap-2 sm:gap-2.5 lg:grid-rows-2">
        {children}
      </div>
    </Surface>
  );
}

/**
 * One compliance figure as a radial chart: a ring whose arc is the figure's
 * share of `total`, the count in its centre, then the title and the growth
 * chip (or a muted line) below. Without a total the ring shows its track
 * alone and the count still reads in the centre.
 */
export function ProgressRadial({
  title,
  tone,
  value,
  total,
  chip,
  fallback,
  href,
  unit = "schools",
}: {
  title: string;
  tone: RowTone;
  value: number | null;
  /** The whole the arc is a share of; null draws the track alone. */
  total: number | null;
  chip?: GrowthChip;
  fallback: string;
  /** Where the cell goes; without one it is a plain tile. */
  href?: string;
  /** What the total counts, shown under the count and read to screen readers. */
  unit?: string;
}) {
  const percent = sharePercent(value, total);
  const colors = ROW_TONE[tone];
  const frame = cn(
    // No frame of its own (owner 2026-12-03: framed tiles left the rings too
    // small beside the Enrolled learners box); the card is the frame, and a
    // soft tint marks the hovered cell.
    "group flex min-h-0 min-w-0 flex-col items-center justify-center gap-1 rounded-xl p-1 text-center text-foreground",
    "transition-colors duration-base ease-out hover:bg-muted/60 motion-reduce:transition-none",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
  );
  const content = (
    <>
      {/* shadcn's Radial Chart - Shape; the bar grows beside its count on the
          first view after a refresh or sign-in. */}
      <IntroRing
        percent={percent}
        barClassName={colors.ring}
        // Phones and tablets: a fixed ring. Beside the Enrolled learners box:
        // whatever height is left in the cell.
        className="h-28 max-w-[9rem] lg:h-auto lg:min-h-0 lg:flex-1"
      >
          {/* Scaled to the ring, as in shadcn's example (big figure, small label). */}
          <Figure value={value} stage={2} className="text-[max(1rem,20cqw)] leading-none" />
          <span className="mt-0.5 max-w-[60%] truncate text-[max(0.625rem,8cqw)] leading-tight text-muted-foreground">
            {total !== null && total > 0 ? `of ${total.toLocaleString("en-US")}` : unit}
          </span>
          {percent !== null ? (
            <span className="sr-only">
              {percent}% of {total!.toLocaleString("en-US")} {unit}
            </span>
          ) : null}
      </IntroRing>
      <div className="flex w-full min-w-0 flex-col items-center gap-0.5">
        {/* The ring carries the tone; the title may wrap to two lines on narrow cells. */}
        <span className="line-clamp-2 max-w-full text-xs font-medium leading-snug sm:text-sm">{title}</span>
        <div className="flex max-w-full justify-center [&_p]:justify-center">
          <ChipLine chip={chip} fallback={value === null ? "Not recorded" : fallback} compact />
        </div>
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
