"use client";

import { useId, useState } from "react";
import { cn } from "@/lib/utils";
import { formatSchoolDate } from "@/lib/format-datetime";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CellText,
  NoValue,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { AralTutor, AralTutorLearner } from "@/components/school-head/aral-program/tutors";

const UNASSIGNED = "__unassigned__";

type Entry = {
  key: string;
  name: string;
  inactive: boolean;
  learners: AralTutorLearner[];
};

/**
 * ARAL program (owner 2026-12-02): Grade and Section's list-beside-a-preview,
 * with the school's ARAL tutors as the list and the picked tutor's ARAL
 * learners as the preview. Read-only: tutors are designated elsewhere.
 */
export function AralTutorsClient({
  tutors,
  unassigned,
}: {
  tutors: AralTutor[];
  unassigned: AralTutorLearner[];
}) {
  const entries: Entry[] = tutors.map((t) => ({
    key: t.id,
    name: t.name,
    inactive: t.inactive,
    learners: t.learners,
  }));
  if (unassigned.length > 0) {
    entries.push({ key: UNASSIGNED, name: "No ARAL tutor yet", inactive: false, learners: unassigned });
  }

  const [pick, setPick] = useState<string | null>(null);
  // A tutor that left the list after a refresh falls back to the first one.
  const picked = entries.find((e) => e.key === pick) ?? entries[0] ?? null;
  const listId = useId();
  const previewId = `${listId}-preview`;

  const choose = (key: string) => {
    setPick(key);
    // Below lg the preview sits under the whole list, so bring it into view.
    if (!window.matchMedia("(min-width: 1024px)").matches) {
      requestAnimationFrame(() =>
        document.getElementById(previewId)?.scrollIntoView({ behavior: "smooth", block: "start" })
      );
    }
  };

  if (!picked) return null;

  return (
    <div className="grid min-w-0 overflow-hidden rounded-lg border border-border/60 lg:grid-cols-12">
      <ul
        aria-label="ARAL tutors"
        className="min-w-0 divide-y divide-border/60 border-b border-border/60 lg:col-span-4 lg:max-h-[36rem] lg:overflow-y-auto lg:border-b-0 lg:border-r"
      >
        {entries.map((e) => {
          const isPicked = e.key === picked.key;
          const isUnassigned = e.key === UNASSIGNED;
          return (
            <li key={e.key}>
              <Button
                type="button"
                variant="ghost"
                aria-pressed={isPicked}
                aria-controls={previewId}
                onClick={() => choose(e.key)}
                className={cn(
                  "h-auto w-full justify-start gap-3 whitespace-normal rounded-none px-3 py-2.5 text-left font-normal transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                  isPicked ? "bg-primary/10 text-primary hover:bg-primary/10" : "hover:bg-muted/50"
                )}
              >
                <span className="min-w-0 flex-1">
                  <span
                    className={cn(
                      "block truncate text-sm font-medium",
                      (isUnassigned || e.inactive) && !isPicked && "text-muted-foreground",
                      e.inactive && "line-through"
                    )}
                  >
                    {e.name}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {learnerCount(e.learners.length)}
                    {e.inactive ? " · Inactive" : ""}
                  </span>
                </span>
              </Button>
            </li>
          );
        })}
      </ul>
      <div id={previewId} className="min-w-0 scroll-mt-24 p-4 lg:col-span-8">
        <TutorPreview entry={picked} isUnassigned={picked.key === UNASSIGNED} />
      </div>
    </div>
  );
}

function learnerCount(n: number): string {
  return `${n} ${n === 1 ? "ARAL learner" : "ARAL learners"}`;
}

function TutorPreview({ entry, isUnassigned }: { entry: Entry; isUnassigned: boolean }) {
  const { learners } = entry;
  return (
    <section aria-label={isUnassigned ? "ARAL learners with no tutor" : `ARAL learners of ${entry.name}`} className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-[10rem] flex-1">
          <p className="text-xs font-medium text-muted-foreground">
            {isUnassigned ? "Awaiting an ARAL tutor" : "ARAL tutor"}
          </p>
          <h3 className="mt-0.5 break-words font-semibold">{entry.name}</h3>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {entry.inactive ? <Badge variant="outline">Inactive</Badge> : null}
          <Badge variant="violet">{learnerCount(learners.length)}</Badge>
        </div>
      </div>
      <div className="min-w-0 sm:rounded-lg sm:border sm:border-border/60 sm:p-3">
        <Table
          density="compact"
          stickyHeader
          containerClassName="max-h-[28rem] rounded-md border border-border/60"
          aria-label={isUnassigned ? "ARAL learners with no tutor" : `ARAL learners of ${entry.name}`}
        >
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead numeric className="w-10 pl-3 pr-2 max-sm:hidden">
                #
              </TableHead>
              <TableHead className="px-2 max-sm:pl-3">Name</TableHead>
              <TableHead className="px-2 max-sm:hidden">Grade and section</TableHead>
              <TableHead className="px-2 max-md:hidden">Adviser</TableHead>
              <TableHead className="w-px whitespace-nowrap pl-2 pr-3">ARAL since</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {learners.map((l, i) => (
              <TableRow key={l.id}>
                <TableCell numeric className="w-10 pl-3 pr-2 text-xs text-muted-foreground max-sm:hidden">
                  {i + 1}
                </TableCell>
                <TableCell className="max-w-0 px-2 max-sm:pl-3">
                  <CellText>{l.name}</CellText>
                  {/* Phone: grade and section sit under the name, so the name keeps its width. */}
                  <span className="block truncate text-xs text-muted-foreground sm:hidden">
                    {placement(l)}
                  </span>
                </TableCell>
                <TableCell className="max-w-0 px-2 text-sm text-muted-foreground max-sm:hidden">
                  <CellText>{placement(l)}</CellText>
                </TableCell>
                <TableCell className="max-w-0 px-2 text-sm text-muted-foreground max-md:hidden">
                  {l.adviserName ? <CellText>{l.adviserName}</CellText> : <NoValue label="No adviser" />}
                </TableCell>
                <TableCell className="w-px whitespace-nowrap pl-2 pr-3 text-sm tabular-nums text-muted-foreground">
                  {l.aralSince ? formatSchoolDate(l.aralSince) : <NoValue label="Not recorded" />}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}

function placement(l: AralTutorLearner): string {
  return l.sectionName ? `${l.gradeLabel} · ${l.sectionName}` : `${l.gradeLabel} · No section`;
}
