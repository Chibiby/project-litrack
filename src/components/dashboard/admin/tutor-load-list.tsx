"use client";

import * as React from "react";
import { FadeScrollList } from "@/components/dashboard/admin/fade-scroll-list";
import { PageNav } from "@/components/ui/pagination";

export type TutorLoadRow = {
  schoolId: string;
  name: string;
  learners: number;
  tutors: number;
  perTutor: number;
};

/** Rows per page on phones and tablets. */
export const TUTOR_LOAD_PAGE_SIZE = 5;

function Row({ s }: { s: TutorLoadRow }) {
  return (
    // Plain table-style rows: a hairline between them, the school name in
    // blue, the figure right-aligned (owner 2026-11-29).
    <li className="flex min-w-0 shrink-0 items-center gap-3 border-b border-foreground/10 px-3 py-4 last:border-0">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-primary" title={s.name}>
          {s.name}
        </p>
        <p className="text-xs tabular-nums text-muted-foreground">
          {s.learners.toLocaleString()} ARAL learners · {s.tutors.toLocaleString()}{" "}
          {s.tutors === 1 ? "tutor" : "tutors"}
        </p>
      </div>
      <p className="shrink-0 whitespace-nowrap text-base font-bold tabular-nums text-foreground">
        {s.perTutor.toFixed(1)}
        <span className="ml-1 text-xs font-normal text-muted-foreground">per tutor</span>
      </p>
    </li>
  );
}

/**
 * Schools by ARAL learners per tutor. A desktop scrolls the whole list inside
 * the card; phones and tablets page it five at a time with the quiet pager
 * (owner 2026-12-02), so the card never holds a scroll area inside the page's
 * own scroll.
 */
export function TutorLoadList({ rows }: { rows: TutorLoadRow[] }) {
  const [page, setPage] = React.useState(1);
  const totalPages = Math.max(1, Math.ceil(rows.length / TUTOR_LOAD_PAGE_SIZE));
  const current = Math.min(page, totalPages);
  const start = (current - 1) * TUTOR_LOAD_PAGE_SIZE;
  const pageRows = rows.slice(start, start + TUTOR_LOAD_PAGE_SIZE);

  return (
    <>
      <FadeScrollList
        aria-label="Most ARAL learners per tutor"
        // Focusable so keyboard users can scroll it.
        tabIndex={0}
        className="hidden max-h-[23rem] flex-col overflow-y-auto overscroll-contain rounded-lg px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:flex"
      >
        {rows.map((s) => (
          <Row key={s.schoolId} s={s} />
        ))}
      </FadeScrollList>
      <div className="flex flex-col px-1 lg:hidden">
        {/* Keyed by page so the new rows reveal again on every page change. */}
        <FadeScrollList
          key={current}
          aria-label={`Most ARAL learners per tutor, page ${current} of ${totalPages}`}
          className="flex flex-col"
        >
          {pageRows.map((s) => (
            <Row key={s.schoolId} s={s} />
          ))}
        </FadeScrollList>
        <PageNav
          compact
          page={current}
          totalPages={totalPages}
          label="Most ARAL learners per tutor pages"
          onPageChange={setPage}
          className="self-center py-2"
        />
      </div>
    </>
  );
}
