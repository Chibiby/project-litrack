import { formatSchoolDate } from "@/lib/format-datetime";
import { masteryPercent, type LlcReportView } from "@/lib/terms/llc";

/** A filed LLC report, read-only: one block per competency, so it reads the same on a phone. */
export function LlcReportDetails({ report }: { report: LlcReportView }) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        {report.tested} {report.tested === 1 ? "learner" : "learners"} tested · Submitted{" "}
        {formatSchoolDate(new Date(report.submittedAt))}
        {report.submittedBy ? ` by ${report.submittedBy}` : ""}
      </p>
      <ol className="divide-y divide-border/60 rounded-lg border border-border/60">
        {report.items.map((item, i) => (
          <li key={i} className="space-y-1 p-3">
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 break-words text-sm font-medium">
                {i + 1}. {item.competency}
              </p>
              <p className="shrink-0 whitespace-nowrap text-right text-sm tabular-nums">
                {item.correct} of {report.tested}
                <span className="block text-xs text-muted-foreground">
                  {masteryPercent(item.correct, report.tested)}% learned it
                </span>
              </p>
            </div>
            <p className="break-words text-sm text-muted-foreground">
              <span className="font-medium text-foreground">Planned help:</span> {item.plan}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}
