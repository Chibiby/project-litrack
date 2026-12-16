import { Fragment } from "react";
import { Table } from "@/components/ui/table";
import { pivotByGrade } from "@/lib/summary/shape/grade-columns";
import type { SummaryCell, SummarySection } from "@/lib/summary/types";
import { formatMean, formatPct } from "./summary-format";

function Value({ cell, figure }: { cell: SummaryCell | undefined; figure: "mean" | "pct" }) {
  if (!cell || cell.base === 0) {
    return (
      <>
        —<span className="sr-only">No grades</span>
      </>
    );
  }
  return <>{figure === "mean" ? formatMean(cell.mean) : formatPct(cell.pct)}</>;
}

const FIGURES = [
  { id: "mean", label: "Average" },
  { id: "pct", label: "Learners scoring 80+" },
] as const;

/**
 * An average section (End of term, Overall) with one column per grade level,
 * then "All grades", and two rows per subject: the average grade and the %
 * of learners scoring 80 or above, under one Subject cell (owner 2026-12-16).
 * The Subject column stays pinned while the grades scroll inside the table.
 */
export function SummaryGradeColumnsTable({ section }: { section: SummarySection }) {
  const { grades, rows } = pivotByGrade(section);
  return (
    <div className="w-full min-w-0 overflow-hidden rounded-lg border border-border/60">
      <Table className="border-separate border-spacing-0">
        <caption className="sr-only">
          {section.title}. Average grade and % of learners scoring 80 or above, per subject and grade level.
        </caption>
        <thead>
          <tr>
            <th
              scope="col"
              className="sticky left-0 z-20 border-b border-r border-border/60 bg-card px-3 py-2.5 text-left text-xs font-medium text-muted-foreground"
            >
              Subject
            </th>
            <th
              scope="col"
              className="border-b border-border/60 bg-card px-3 py-2.5 text-left text-xs font-medium text-muted-foreground"
            >
              Figure
            </th>
            {grades.map((grade) => (
              <th
                key={grade}
                scope="col"
                className="whitespace-nowrap border-b border-border/60 bg-card px-3 py-2.5 text-right text-xs font-medium text-muted-foreground"
              >
                {grade}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <Fragment key={`${row.scope}|${row.bucket.id}`}>
              {FIGURES.map((figure, i) => (
                <tr key={figure.id} className="group/row transition-colors hover:bg-muted/40">
                  {i === 0 ? (
                    <th
                      scope="rowgroup"
                      rowSpan={FIGURES.length}
                      className="sticky left-0 z-10 border-b border-r border-border/60 bg-card px-3 py-2 text-left align-middle text-sm font-semibold"
                    >
                      {row.bucket.label}
                    </th>
                  ) : null}
                  <th
                    scope="row"
                    className={`whitespace-nowrap px-3 py-2 text-left text-xs font-normal text-muted-foreground ${i === FIGURES.length - 1 ? "border-b border-border/60" : ""}`}
                  >
                    {figure.label}
                  </th>
                  {row.cells.map((cell, c) => (
                    <td
                      key={grades[c]}
                      className={`whitespace-nowrap px-3 py-2 text-right text-sm tabular-nums ${figure.id === "mean" ? "font-medium" : "text-muted-foreground"} ${c === row.cells.length - 1 ? "bg-muted/30 font-semibold" : ""} ${i === FIGURES.length - 1 ? "border-b border-border/60" : ""}`}
                    >
                      <Value cell={cell} figure={figure.id} />
                    </td>
                  ))}
                </tr>
              ))}
            </Fragment>
          ))}
        </tbody>
      </Table>
    </div>
  );
}
