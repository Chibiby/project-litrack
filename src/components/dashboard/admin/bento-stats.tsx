import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  CircleCheck,
  FileWarning,
  Clock,
  Minus,
  Scale,
  Settings2,
  Sparkles,
  UserRoundCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Surface } from "@/components/ui/surface";
import { Button } from "@/components/ui/button";
import { CountUp } from "@/components/ui/count-up";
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

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      <Surface as="section" aria-labelledby="bento-enrolled" className="flex min-w-0 flex-col gap-4 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 id="bento-enrolled" className="pt-1 text-sm font-medium text-muted-foreground">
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
            className="min-w-28 max-w-44 flex-1 rounded-full bg-warning-400 text-warning-950 hover:bg-warning-500 shadow-sm"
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

      <Surface as="section" aria-label="Data compliance" className="grid min-w-0 grid-cols-2 gap-2.5 p-2.5 sm:gap-3 sm:p-3">
        <Tile
          accent
          title="Complete data"
          icon={CircleCheck}
          value={counts.completeDataSchools}
          chip={chips.completeDataSchools}
          fallback={noChip}
          href={ADMIN_ROUTES.divisionSummaryFacet("full-compliance")}
        />
        <Tile
          title="No data"
          icon={Users}
          value={counts.noDataSchools}
          chip={chips.noDataSchools}
          fallback={noChip}
          href={complianceHref("NO_ENCODED_DATA")}
        />
        <Tile
          title="Not updated"
          icon={Clock}
          value={counts.notUpdatedSchools}
          chip={chips.notUpdatedSchools}
          fallback={noChip}
          href={complianceHref("NOT_UPDATED")}
        />
        <Tile
          title="Discrepancies"
          icon={FileWarning}
          value={counts.discrepancySchools}
          chip={chips.discrepancySchools}
          fallback={noChip}
          href={complianceHref("DISCREPANCIES")}
        />
      </Surface>
    </div>
  );
}

function Figure({
  value,
  decimals = false,
  className,
}: {
  value: number | null;
  decimals?: boolean;
  className?: string;
}) {
  return (
    <p className={cn("font-bold tabular-nums tracking-tight", className)}>
      {value === null ? (
        <>
          <span aria-hidden>—</span>
          <span className="sr-only">No data</span>
        </>
      ) : (
        <CountUp value={decimals ? value.toFixed(1) : value} />
      )}
    </p>
  );
}

const CHIP_TONE: Record<GrowthChip["tone"], string> = {
  good: "bg-success-500/12 text-success-strong",
  bad: "bg-danger-500/12 text-danger-strong",
  neutral: "bg-muted text-muted-foreground",
};

const CHIP_ICON: Record<GrowthChip["direction"], LucideIcon> = {
  up: ArrowUp,
  down: ArrowDown,
  flat: Minus,
};

const DIRECTION_WORD: Record<GrowthChip["direction"], string> = {
  up: "Up",
  down: "Down",
  flat: "No change,",
};

/** The growth chip and its "vs last week", or a muted line when there is no chip. */
function ChipLine({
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
        {chip.amount}
      </span>
      <span>vs last week</span>
    </p>
  );
}

function MiniCard({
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
  );
}

function Tile({
  title,
  icon: Icon,
  value,
  chip,
  fallback,
  href,
  accent = false,
}: {
  title: string;
  icon: LucideIcon;
  value: number | null;
  chip?: GrowthChip;
  fallback: string;
  href: string;
  accent?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group flex min-h-[9.5rem] min-w-0 flex-col gap-3 rounded-xl p-3.5 sm:p-4",
        "transition-[transform,box-shadow] duration-base ease-out hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        accent
          ? "bg-primary text-white shadow-md dark:bg-blue-600"
          : "glass-card border text-foreground"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className={cn("text-xs font-medium sm:text-sm", accent ? "text-white/90" : "text-muted-foreground")}>
          {title}
        </span>
        <span
          aria-hidden
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-full",
            accent ? "bg-glass/20 text-white" : "bg-card text-muted-foreground shadow-sm"
          )}
        >
          <Icon className="size-4" />
        </span>
      </div>
      <Figure value={value} className="text-3xl sm:text-4xl" />
      <div className="mt-auto">
        <ChipLine chip={chip} fallback={value === null ? "Not recorded" : fallback} onAccent={accent} />
      </div>
    </Link>
  );
}
