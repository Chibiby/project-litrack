import {
  BarChart3,
  Calculator,
  ListChecks,
  PieChart,
  SearchX,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { DashboardBarChart, DashboardLineChart } from "@/components/dashboard/lazy-charts";
import { EmptyState } from "@/components/dashboard/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { cellOf } from "@/lib/summary/shape/rollup";
import { NOT_ANSWERED, NOT_APPLICABLE, NOT_COLLECTED, NO_RECORD } from "@/lib/summary/shape/section";
import type { SummaryGroup, SummaryLevel, SummarySection } from "@/lib/summary/types";
import { SummaryTable } from "./summary-table";
import { SummaryGradeColumnsTable } from "./summary-grade-columns-table";
import { SummaryTablePager } from "./summary-table-pager";
import { SummaryTableFrame } from "./summary-table-nav";
import { sectionAnchorId } from "./summary-href";
import { clearSearchHref, pagingInfo, type SchoolPaging } from "./summary-school-paging";

const KIND_ICON: Record<SummarySection["kind"], LucideIcon> = {
  single: PieChart,
  multi: ListChecks,
  rate: TrendingUp,
  average: Calculator,
};

const ROW_HEADER: Record<SummaryLevel, string> = {
  overall: "Scope",
  district: "District",
  school: "School",
};

function overallTotal(section: SummarySection): SummaryGroup | null {
  const totals = section.table.groups.filter((g) => !g.gradeType);
  return totals.length === 1 ? totals[0]! : null;
}

/** Buckets that mean "no figure", not a real level — they dominate the scale and are chart-only noise. Kept in the table. */
const NO_DATA_BUCKET_IDS = new Set<string>([NOT_ANSWERED, NOT_APPLICABLE, NOT_COLLECTED, NO_RECORD]);

function isEmpty(section: SummarySection): boolean {
  if (section.buckets.length === 0) return true;
  return section.table.groups.every(
    (g) => g.base === 0 && Object.values(g.cells).every((c) => c.count === 0 && c.base === 0)
  );
}

/**
 * A chart only where it reads faster than the table: the overall distribution
 * of a single-choice question, and the attendance rate over time. The table
 * beside it carries the same figures for screen readers, so the chart is
 * hidden from them.
 */
function SectionChart({ section, level }: { section: SummarySection; level: SummaryLevel }) {
  if (!hasSectionChart(section, level)) return null;
  const total = overallTotal(section)!;
  if (section.kind === "rate") {
    const data = section.buckets.map((b) => ({ name: b.label, value: cellOf(total, b.id).pct ?? 0 }));
    return (
      <div aria-hidden className="mb-4 min-w-0">
        <DashboardLineChart data={data} height={200} tickFontSize={12} />
      </div>
    );
  }
  const buckets = section.buckets.filter((b) => !NO_DATA_BUCKET_IDS.has(b.id));
  const data = buckets.map((b) => ({ name: b.label, value: cellOf(total, b.id).count }));
  return (
    <div aria-hidden className="mb-4 min-w-0">
      <DashboardBarChart data={data} horizontal />
    </div>
  );
}

/** Whether `SectionChart` draws a chart for this section (also sizes its skeleton). */
function hasSectionChart(section: SummarySection, level: SummaryLevel): boolean {
  if (level !== "overall") return false;
  const total = overallTotal(section);
  if (!total || total.base === 0) return false;
  if (section.kind === "rate") return section.buckets.length >= 2;
  if (section.kind !== "single") return false;
  const buckets = section.buckets.filter((b) => !NO_DATA_BUCKET_IDS.has(b.id));
  if (buckets.length > 10) return false;
  return buckets.filter((b) => cellOf(total, b.id).count > 0).length >= 2;
}

const SECTION_CARD =
  "min-w-0 scroll-mt-24 rounded-lg border border-border/80 bg-card text-card-foreground shadow-card";

/** The card's header band: kind icon, title, what the figures are a share of, and the note. */
function SectionHeader({ section }: { section: SummarySection }) {
  const kindNote =
    section.kind === "single"
      ? "Each row adds up to 100%."
      : section.kind === "multi"
        ? "One can be counted in more than one column, so rows do not add up to 100%."
        : null;
  const Icon = KIND_ICON[section.kind];
  return (
    <div className="flex items-start gap-3 border-b border-border/60 px-4 py-4 sm:px-5">
      <span
        aria-hidden
        className="flex size-10 shrink-0 items-center justify-center rounded-md icon-glass text-blue-700 dark:text-blue-200"
      >
        <Icon className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <h2 id={`${sectionAnchorId(section.id)}-title`} className="text-base font-semibold tracking-tight">
          {section.title}
        </h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {section.baseLabel}
          {kindNote ? `. ${kindNote}` : ""}
        </p>
        {section.note ? <p className="mt-1.5 text-xs text-muted-foreground">{section.note}</p> : null}
      </div>
    </div>
  );
}

/**
 * A section card whose table is still streaming in (a later part of the page,
 * see `section-parts.ts`). The figures are already known, so the header is the
 * real one, the anchor works for the "On this page" links, and the body keeps
 * the table's row count and the chart's place.
 */
export function SummarySectionCardSkeleton({
  section,
  level,
  paging,
}: {
  section: SummarySection;
  level: SummaryLevel;
  paging?: SchoolPaging;
}) {
  const rows = (paging?.page.section ?? section).table.groups.length;
  const chart = !isEmpty(section) && hasSectionChart(section, level);
  return (
    <section
      id={sectionAnchorId(section.id)}
      aria-labelledby={`${sectionAnchorId(section.id)}-title`}
      aria-busy="true"
      className={SECTION_CARD}
    >
      <SectionHeader section={section} />
      <div className="min-w-0 p-3 sm:p-5" aria-hidden>
        {chart ? (
          <Skeleton className="mb-4 w-full rounded-lg" style={{ height: section.kind === "rate" ? 200 : 220 }} />
        ) : null}
        <div className="overflow-hidden rounded-md border border-border/60">
          <div className="flex h-11 items-center gap-3 border-b border-border/60 px-3 lg:h-9">
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className="ml-auto h-3.5 w-1/2" />
          </div>
          {Array.from({ length: Math.max(rows, 1) }, (_, i) => (
            <div key={i} className="flex h-[3.75rem] items-start gap-3 border-b border-border/40 px-3 py-2.5 last:border-0">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="ml-auto h-4 w-1/2" />
            </div>
          ))}
        </div>
        {paging ? <Skeleton className="mt-3 h-11 w-full lg:h-9" /> : null}
      </div>
    </section>
  );
}

export function SummarySectionCard({
  section,
  level,
  paging,
}: {
  /** The whole section, even when `paging` shows only one page of its schools. */
  section: SummarySection;
  level: SummaryLevel;
  /** By-school tables of a many-school scope: one page of rows, sortable, with a pager. */
  paging?: SchoolPaging;
}) {
  return (
    <section
      id={sectionAnchorId(section.id)}
      aria-labelledby={`${sectionAnchorId(section.id)}-title`}
      className={SECTION_CARD}
    >
      <SectionHeader section={section} />
      <div className="min-w-0 p-3 sm:p-5">
        {isEmpty(section) ? (
          <EmptyState
            icon={BarChart3}
            title="Nothing recorded yet"
            description="No figures exist for this table in the chosen scope and period."
            className="py-8"
          />
        ) : paging && paging.query && pagingInfo(paging).matched === 0 ? (
          <EmptyState
            icon={SearchX}
            title={
              pagingInfo(paging).unit === "districts"
                ? "No districts match your search"
                : "No schools match your search"
            }
            description={
              pagingInfo(paging).unit === "districts"
                ? `No district name in this table contains “${paging.query}”.`
                : `No school name or ID in this table contains “${paging.query}”.`
            }
            actionHref={clearSearchHref(paging)}
            actionLabel="Clear search"
            className="py-8"
          />
        ) : (
          <>
            <SectionChart section={section} level={level} />
            {paging ? (
              <SummaryTableFrame>
                <SummaryTable section={section} rowHeader={ROW_HEADER[level]} paging={paging} />
                <SummaryTablePager paging={paging} sectionId={section.id} sectionTitle={section.title} />
              </SummaryTableFrame>
            ) : section.kind === "average" && section.byGrade && level === "overall" ? (
              <SummaryGradeColumnsTable section={section} />
            ) : (
              <SummaryTable section={section} rowHeader={ROW_HEADER[level]} />
            )}
          </>
        )}
      </div>
    </section>
  );
}
