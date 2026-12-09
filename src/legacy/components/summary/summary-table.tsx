import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { Table } from "@/legacy/components/ui/table";
import { SummaryTableNavLink } from "@/components/summary/summary-table-nav";
import { cn } from "@/lib/utils";
import { cellOf } from "@/lib/summary/shape/rollup";
import { NOT_COLLECTED } from "@/lib/summary/shape/section";
import type { SummaryBucket, SummaryGroup, SummarySection } from "@/lib/summary/types";
import { formatCount, formatMean, formatPct } from "@/components/summary/summary-format";
import { sortHref, type SchoolPaging } from "@/components/summary/summary-school-paging";

type Block = { total: SummaryGroup; grades: SummaryGroup[] };

/**
 * Rollup emits each level row's grade rows first and its "All grades" total
 * last. The table shows the total first, with the grades under it.
 */
function toBlocks(groups: readonly SummaryGroup[]): Block[] {
  const blocks: Block[] = [];
  let pending: SummaryGroup[] = [];
  for (const group of groups) {
    if (group.gradeType) {
      pending.push(group);
      continue;
    }
    blocks.push({ total: group, grades: pending });
    pending = [];
  }
  for (const orphan of pending) blocks.push({ total: orphan, grades: [] });
  return blocks;
}

/** A "Not collected" column that is empty in every row says nothing; drop it. */
function visibleBuckets(section: SummarySection): SummaryBucket[] {
  return section.buckets.filter(
    (b) =>
      b.id !== NOT_COLLECTED ||
      section.table.groups.some((g) => cellOf(g, b.id).count > 0)
  );
}

function isNotCollectedRow(group: SummaryGroup): boolean {
  return (
    Boolean(group.gradeType) &&
    group.base > 0 &&
    cellOf(group, NOT_COLLECTED).count === group.base
  );
}

function hasTotalColumn(kind: SummarySection["kind"]): boolean {
  return kind === "single" || kind === "multi";
}

function Cell({
  section,
  group,
  bucket,
}: {
  section: SummarySection;
  group: SummaryGroup;
  bucket: SummaryBucket;
}) {
  const cell = cellOf(group, bucket.id);
  const override =
    group.gradeType && section.gradeBucketLabels?.[group.gradeType]?.[bucket.id];
  const gradeLabel = override && override !== bucket.label ? override : null;
  const notes = section.cellNotes?.[group.key]?.[bucket.id];

  let primary: string;
  let secondary: string;
  if (section.kind === "rate") {
    primary = formatPct(cell.pct);
    secondary = `${formatCount(cell.count)} of ${formatCount(cell.base)}`;
  } else if (section.kind === "average") {
    primary = cell.base > 0 ? `Avg ${formatMean(cell.mean)}` : "—";
    secondary =
      cell.base > 0 ? `80+: ${formatCount(cell.count)} (${formatPct(cell.pct)})` : "No grades";
  } else {
    primary = formatCount(cell.count);
    secondary = formatPct(cell.pct);
  }

  return (
    <td
      className={cn(
        "border-b border-border/60 px-3 py-2.5 text-right align-top tabular-nums",
        cell.count === 0 && section.kind !== "average" && "text-muted-foreground"
      )}
    >
      <span className="block text-sm font-medium">{primary}</span>
      <span className="block text-xs text-muted-foreground">{secondary}</span>
      {gradeLabel ? (
        <span className="mt-0.5 block text-xs text-muted-foreground">{gradeLabel}</span>
      ) : null}
      {notes && notes.length > 0 ? (
        <ul className="ml-auto mt-1 max-w-56 space-y-0.5 text-left text-xs text-foreground/80">
          {notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      ) : null}
    </td>
  );
}

function Row({
  section,
  group,
  buckets,
  indent,
  isTotalOfGrades,
}: {
  section: SummarySection;
  group: SummaryGroup;
  buckets: SummaryBucket[];
  indent: boolean;
  isTotalOfGrades: boolean;
}) {
  const notCollected = isNotCollectedRow(group);
  return (
    <tr
      className={cn("group/row transition-colors hover:bg-muted/40", isTotalOfGrades && "bg-muted/30")}
      data-group-key={group.key}
    >
      <th
        scope="row"
        className={cn(
          "sticky left-0 z-10 min-w-40 max-w-64 border-b border-r border-border/60 px-3 py-2.5 text-left align-top text-sm font-normal",
          isTotalOfGrades ? "bg-muted" : "bg-card group-hover/row:bg-muted/60",
          indent && "pl-7"
        )}
      >
        {indent ? (
          <span className="block text-foreground">{group.gradeLabel ?? group.gradeType}</span>
        ) : (
          <>
            <span className="block font-semibold text-foreground">{group.label}</span>
            {section.byGrade && group.gradeLabel ? (
              <span className="block text-xs text-muted-foreground">{group.gradeLabel}</span>
            ) : null}
          </>
        )}
      </th>
      {hasTotalColumn(section.kind) ? (
        <td className="border-b border-border/60 px-3 py-2.5 text-right align-top text-sm font-medium tabular-nums">
          {formatCount(group.base)}
        </td>
      ) : null}
      {notCollected ? (
        <td
          colSpan={buckets.length}
          className="border-b border-border/60 px-3 py-2.5 align-top text-sm text-muted-foreground"
        >
          Not collected for this grade
        </td>
      ) : (
        buckets.map((bucket) => (
          <Cell key={bucket.id} section={section} group={group} bucket={bucket} />
        ))
      )}
    </tr>
  );
}

export type SummaryTableProps = {
  /** All of the section; with `paging`, the columns come from here, the rows from the page. */
  section: SummarySection;
  /** First column heading, e.g. "District" or "School". */
  rowHeader?: string;
  /** By-school tables only: one page of schools, with sortable headers. */
  paging?: SchoolPaging;
};

const TH_BASE = "border-b border-border/60 bg-card text-xs font-semibold text-muted-foreground";

/** A header cell that is a plain sort link when the table is paged. */
function HeaderCell({
  paging,
  sectionId,
  column,
  align,
  className,
  children,
}: {
  paging: SchoolPaging | undefined;
  sectionId: string;
  column: string;
  align: "left" | "right";
  className?: string;
  children: ReactNode;
}) {
  const active = paging?.params.sort === column;
  const dir = paging?.params.dir;
  const Arrow = !active ? ArrowUpDown : dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <th
      scope="col"
      aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : undefined}
      className={cn(
        TH_BASE,
        align === "left" ? "text-left align-bottom" : "text-right align-bottom",
        paging ? "p-0" : "px-3 py-2.5",
        className
      )}
    >
      {paging ? (
        <SummaryTableNavLink
          href={sortHref(paging, sectionId, column)}
          className={cn(
            "group/sort flex min-h-11 w-full items-center gap-1 px-3 py-2.5 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring lg:min-h-9",
            align === "right" ? "justify-end text-right" : "justify-start text-left",
            active && "text-foreground"
          )}
        >
          <span className="sr-only">Sort by </span>
          <span>{children}</span>
          {/* Only the sorted column shows its arrow; the rest reveal one on hover or focus. */}
          <Arrow
            className={cn(
              "size-3.5 shrink-0 transition-opacity",
              !active && "opacity-0 group-hover/sort:opacity-50 group-focus-visible/sort:opacity-50"
            )}
            aria-hidden
          />
        </SummaryTableNavLink>
      ) : (
        children
      )}
    </th>
  );
}

/**
 * Count and % cells for one summary section, first column pinned. Wide tables
 * scroll inside the `Table` primitive's own box, so the page itself never
 * scrolls sideways.
 */
export function SummaryTable({ section, rowHeader = "Group", paging }: SummaryTableProps) {
  const buckets = visibleBuckets(section);
  const blocks = toBlocks((paging?.page.section ?? section).table.groups);
  const totalHeader = section.kind === "multi" ? "Population" : "Total";

  return (
    <div className="w-full min-w-0 overflow-hidden rounded-lg border border-border/60">
      <Table className="border-separate border-spacing-0">
        <caption className="sr-only">
          {section.title}. {section.baseLabel}
        </caption>
        <thead>
          <tr>
            <HeaderCell
              paging={paging}
              sectionId={section.id}
              column="name"
              align="left"
              className="sticky left-0 z-20 border-r border-border/60"
            >
              {section.byGrade ? `${rowHeader} / grade` : rowHeader}
            </HeaderCell>
            {hasTotalColumn(section.kind) ? (
              <HeaderCell paging={paging} sectionId={section.id} column="total" align="right">
                {totalHeader}
              </HeaderCell>
            ) : null}
            {buckets.map((bucket) => (
              <HeaderCell
                key={bucket.id}
                paging={paging}
                sectionId={section.id}
                column={bucket.id}
                align="right"
                className="min-w-[7rem] max-w-44"
              >
                {bucket.label}
              </HeaderCell>
            ))}
          </tr>
        </thead>
        <tbody>
          {blocks.map((block) => (
            <BlockRows key={block.total.key} section={section} block={block} buckets={buckets} />
          ))}
        </tbody>
      </Table>
    </div>
  );
}

function BlockRows({
  section,
  block,
  buckets,
}: {
  section: SummarySection;
  block: Block;
  buckets: SummaryBucket[];
}) {
  const hasGrades = block.grades.length > 0;
  return (
    <>
      <Row
        section={section}
        group={block.total}
        buckets={buckets}
        indent={false}
        isTotalOfGrades={hasGrades}
      />
      {block.grades.map((grade) => (
        <Row
          key={grade.key}
          section={section}
          group={grade}
          buckets={buckets}
          indent
          isTotalOfGrades={false}
        />
      ))}
    </>
  );
}
