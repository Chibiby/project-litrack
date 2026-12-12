import { formatSchoolDate } from "@/lib/format-datetime";
import type { LlcFeedbackView, LlcReportView } from "@/lib/terms/llc";

/**
 * A filed LLC report, read-only: the competencies learners found hardest
 * first (highest share not mastered), each with its percent and a bar. The
 * ones at 0% are counted in one line rather than listed.
 */
export function LlcReportDetails({ report }: { report: LlcReportView }) {
  const hard = report.items
    .map((item, order) => ({ ...item, order }))
    .filter((i) => i.percent > 0)
    .sort((a, b) => b.percent - a.percent || a.order - b.order);
  const zero = report.items.length - hard.length;
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Submitted {formatSchoolDate(new Date(report.submittedAt))}
        {report.submittedBy ? ` by ${report.submittedBy}` : ""}
      </p>
      {hard.length === 0 ? (
        <p className="rounded-lg border border-border/60 p-3 text-sm">
          Every learner mastered all {report.items.length} competencies.
        </p>
      ) : (
        <ol className="divide-y divide-border/60 rounded-lg border border-border/60">
          {hard.map((item) => (
            <li key={item.competency} className="space-y-1.5 p-3">
              <div className="flex items-start justify-between gap-3">
                <p className="min-w-0 break-words text-sm">{item.competency}</p>
                <p className="shrink-0 whitespace-nowrap text-right text-sm font-semibold tabular-nums">
                  {item.percent}%
                </p>
              </div>
              <div
                className="h-1.5 overflow-hidden rounded-full bg-muted"
                role="img"
                aria-label={`${item.percent}% of learners did not master it`}
              >
                <div className="h-full rounded-full bg-warning-500" style={{ width: `${item.percent}%` }} />
              </div>
            </li>
          ))}
        </ol>
      )}
      {hard.length > 0 && zero > 0 ? (
        <p className="text-xs text-muted-foreground">
          {zero} other {zero === 1 ? "competency was" : "competencies were"} mastered by every learner (0%).
        </p>
      ) : null}
      <p className="text-xs text-muted-foreground">Percent of learners who did not master each competency.</p>
    </div>
  );
}

/** The teacher's closing feedback on a subject's reports for one term. */
export function LlcFeedbackDetails({ feedback }: { feedback: LlcFeedbackView }) {
  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <h3 className="text-sm font-semibold">Hardest competencies</h3>
        <p className="whitespace-pre-line break-words text-sm text-muted-foreground">{feedback.hardest}</p>
      </div>
      <div className="space-y-1">
        <h3 className="text-sm font-semibold">Best practices to resolve them</h3>
        <p className="whitespace-pre-line break-words text-sm text-muted-foreground">{feedback.practices}</p>
      </div>
      <p className="text-xs text-muted-foreground">
        Submitted {formatSchoolDate(new Date(feedback.submittedAt))}
        {feedback.submittedBy ? ` by ${feedback.submittedBy}` : ""}
      </p>
    </div>
  );
}
