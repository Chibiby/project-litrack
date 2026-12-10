import { BarChart3, FileCheck2, FileX2, Lock, Trophy } from "lucide-react";
import { Surface } from "@/components/ui/surface";
import { CountUp } from "@/components/ui/count-up";
import {
  GroupMiniCard,
  NoTrend,
  RankedRingCard,
} from "@/components/admin/management/summary-cards";
import { TermsReportPanel } from "@/components/terms/terms-report-panel";
import { loadTermSheet, type SheetScope } from "@/lib/terms/sheet-data";
import { termGradingScale } from "@/lib/terms/grading-scale";
import type { SheetStats, SheetUrlState } from "@/lib/terms/sheet-view";
import type { TermGradesExportInput } from "@/lib/validators/term-grade.schema";

/**
 * Everything under the banner: the figures, the auto-lock notice and the
 * table panel. One async component behind one Suspense boundary, because the
 * figures and the grid come out of the same score read and must agree.
 *
 * Every gate has already run in the page; nothing here can turn the sheet into
 * a refusal.
 */
export async function TermsReportBody({
  schoolId,
  schoolYearId,
  scopes,
  state,
  page,
  basePath,
  sections,
  termLabel,
  readOnly,
  canSave,
  exportScope,
  scopeControl,
}: {
  schoolId: string;
  schoolYearId: string;
  scopes: SheetScope[];
  state: SheetUrlState;
  page: number;
  basePath: string;
  sections: { id: string; name: string }[];
  termLabel: string;
  readOnly: boolean;
  canSave: boolean;
  exportScope: Pick<TermGradesExportInput, "gradeLevelId" | "section" | "sectionIds">;
  /** The advisory picker, shown beside the search box. Multi-advisory only. */
  scopeControl?: React.ReactNode;
}) {
  const data = await loadTermSheet({
    schoolId,
    schoolYearId,
    term: state.term,
    scopes,
    q: state.q,
    page,
    pageSize: state.pageSize,
    route: basePath,
  });
  const { stats } = data;
  const allLetterScale =
    scopes.length > 0 && scopes.every((s) => termGradingScale(s.gradeType) === "LETTER");

  return (
    <>
      <TermsReportSummary
        stats={stats}
        averageEntries={data.averageEntries}
        allLetterScale={allLetterScale}
      />

      <div className="mt-3 sm:mt-4">
        <TermsReportPanel
          basePath={basePath}
          state={state}
          sections={sections}
          groups={data.groups}
          completionPct={stats.completionPct}
          termLabel={termLabel}
          readOnly={readOnly}
          canSave={canSave}
          exportScope={exportScope}
          page={data.page}
          totalPages={data.pageCount}
          totalCount={data.totalCount}
          scopeControl={scopeControl}
        />
      </div>
    </>
  );
}

/**
 * The figures and the auto-lock notice. The figures use the teacher Learners
 * page's stat-group shape (owner request 2026-12-07): learners in scope as the
 * headline with four breakdown cards (6/10), beside a ring of the class
 * average and the four highest general averages (4/10).
 */
export function TermsReportSummary({
  stats,
  averageEntries = [],
  /** Every scope in view is Grade 1 (letter marks) — the class average has nothing to compute. */
  allLetterScale = false,
}: {
  stats: SheetStats;
  averageEntries?: { name: string; value: number; hint?: string }[];
  allLetterScale?: boolean;
}) {
  const classAverage = stats.classAverage === null ? "—" : stats.classAverage.toFixed(2);
  return (
    <>
      <div className="mt-3 grid min-w-0 gap-4 sm:mt-4 lg:grid-cols-10">
        <div className="min-w-0 lg:col-span-6">
          <Surface
            as="section"
            aria-label="Learners"
            className="flex min-w-0 flex-col gap-2 p-4 sm:gap-4 sm:p-5 lg:h-full"
          >
            <h2 className="pt-1 text-sm font-medium text-muted-foreground">Learners</h2>
            <div className="flex flex-col gap-2">
              <p className="text-3xl font-bold tabular-nums tracking-tight sm:text-[2.75rem]">
                <CountUp value={stats.total} />
              </p>
              <NoTrend />
            </div>
            <div className="glass-card rounded-xl border border-foreground/[0.08] p-2.5 dark:border-white/10">
              <p className="px-1 pb-2 text-xs font-medium text-muted-foreground max-sm:sr-only">Breakdown</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <GroupMiniCard
                  accent
                  label="Grades saved"
                  value={`${stats.complete} / ${stats.total}`}
                  icon={FileCheck2}
                />
                <GroupMiniCard
                  label="Grades missing"
                  value={stats.total - stats.complete}
                  icon={FileX2}
                />
                <GroupMiniCard
                  label="Completion rate"
                  value={`${stats.completionPct}%`}
                  icon={BarChart3}
                />
                <GroupMiniCard label="Class average" value={classAverage} icon={Trophy} />
              </div>
            </div>
          </Surface>
        </div>
        <RankedRingCard
          title="Class average and top learners"
          entries={averageEntries}
          centre={classAverage}
          centreLabel="class average"
          format={(v) => v.toFixed(2)}
          footnote={
            allLetterScale
              ? "Not computed for letter marks: Grade 1 has no general average."
              : "Based on saved grades: only learners with every subject graded count. Other is the average of the rest."
          }
        />
      </div>

      <div className="mt-3 flex items-center gap-3 rounded-lg border border-warning-200 bg-warning-50/70 p-3 dark:border-warning-900/60 dark:bg-warning-950/30 sm:mt-4 sm:p-4">
        <span
          className="flex size-9 shrink-0 items-center justify-center rounded-md icon-glass text-warning-700 dark:text-warning-200 sm:size-10"
          aria-hidden
        >
          <Lock className="size-4 sm:size-5" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-warning-800 dark:text-warning-100 sm:text-base">
            Auto-Lock After Term Ends
          </p>
          <p className="mt-0.5 text-xs leading-snug text-warning-900/75 dark:text-warning-100/75 sm:text-sm sm:leading-relaxed">
            This term will be automatically locked once the term duration has passed. Locked
            terms are read-only.
          </p>
        </div>
      </div>
    </>
  );
}
