"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import Papa from "papaparse";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  NoValue,
} from "@/legacy/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  commitLearnerImport,
  getLearnerImportTemplate,
  previewLearnerImport,
} from "@/lib/actions/import-learners";
import {
  LEARNER_CSV_HEADERS,
  normalizeLearnerCsvHeader,
  type ImportRowResult,
} from "@/lib/learners/import-csv";
import { callAction } from "@/lib/ui/call-action";
import { toastFailure } from "@/lib/ui/toast-failure";
import { Download, FileUp, Loader2, ArrowLeft } from "lucide-react";

const UNREADABLE_FILE_MESSAGE =
  "That file couldn't be read. Save it as a .csv file (UTF-8) and try again.";

// Mirrors the 500-row cap in commitLearnerImport/previewLearnerImport; a
// "use server" module cannot export a constant to share.
const MAX_IMPORT_ROWS = 500;

type Step = "upload" | "preview" | "done";

type SkippedRow = { rowNumber: number; name: string; reason: string };

function csvSafe(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

function collectSkippedRows(results: ImportRowResult[], allowDuplicates: boolean): SkippedRow[] {
  const skipped: SkippedRow[] = [];
  for (const r of results) {
    if (!r.ok) {
      skipped.push({
        rowNumber: r.rowNumber,
        name: r.rawPreview || "(no name)",
        reason: r.errors.join("; "),
      });
    } else if (r.duplicateWarning && !allowDuplicates) {
      skipped.push({
        rowNumber: r.rowNumber,
        name: `${r.data.firstName} ${r.data.lastName}`,
        reason: "Possible duplicate (same name and age as an existing learner or an earlier row)",
      });
    }
  }
  return skipped;
}

type Props = {
  gradeLevelId: string;
  gradeLabel: string;
};

function downloadBlob(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function LearnerImportWizard({ gradeLevelId, gradeLabel }: Props) {
  const [step, setStep] = useState<Step>("upload");
  const [rawRows, setRawRows] = useState<Record<string, unknown>[]>([]);
  const [results, setResults] = useState<ImportRowResult[]>([]);
  const [summary, setSummary] = useState({
    valid: 0,
    invalid: 0,
    duplicateWarnings: 0,
  });
  const [allowDuplicates, setAllowDuplicates] = useState(false);
  const [commitStats, setCommitStats] = useState<{
    imported: number;
    skippedInvalid: number;
    skippedDuplicate: number;
  } | null>(null);
  const [pending, startTransition] = useTransition();
  /**
   * Which server round-trip is running. All three share one transition, so
   * `pending` alone cannot say whether the template, the parse, or the commit
   * is in flight — and it would spin the template button during an import.
   */
  const [busy, setBusy] = useState<"template" | "parse" | "commit" | null>(null);

  const validCount = useMemo(
    () => results.filter((r) => r.ok && (allowDuplicates || !r.duplicateWarning)).length,
    [results, allowDuplicates]
  );

  const doneHeadingRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (step === "done") doneHeadingRef.current?.focus();
  }, [step]);

  const skippedRows = useMemo(
    () => (step === "done" ? collectSkippedRows(results, allowDuplicates) : []),
    [step, results, allowDuplicates]
  );

  function handleDownloadSkipped() {
    const csv = Papa.unparse(
      skippedRows.map((s) => ({
        row: csvSafe(String(s.rowNumber)),
        name: csvSafe(s.name),
        reason: csvSafe(s.reason),
      }))
    );
    downloadBlob("litrack-skipped-rows.csv", csv, "text/csv;charset=utf-8");
  }

  function handleTemplate() {
    setBusy("template");
    startTransition(async () => {
      try {
        const res = await callAction(() => getLearnerImportTemplate({ gradeLevelId }));
        if (!res.ok) {
          toastFailure(res);
          return;
        }
        downloadBlob("litrack-learner-import-template.csv", res.data.csv, "text/csv;charset=utf-8");
        toast.success("Template downloaded");
      } finally {
        setBusy(null);
      }
    });
  }

  function handleFile(file: File | null) {
    if (!file) return;
    Papa.parse<Record<string, unknown>>(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => normalizeLearnerCsvHeader(h),
      complete: (parsed) => {
        if (parsed.errors.length > 0 && !parsed.data.length) {
          toast.error(UNREADABLE_FILE_MESSAGE);
          return;
        }
        const rows = parsed.data.filter((r) =>
          LEARNER_CSV_HEADERS.some((h) => String(r[h] ?? "").trim())
        );
        if (rows.length === 0) {
          toast.error("No data rows found in CSV");
          return;
        }
        setRawRows(rows);
        setBusy("parse");
        startTransition(async () => {
          try {
            const res = await callAction(() => previewLearnerImport({ gradeLevelId, rows }));
            if (!res.ok) {
              toastFailure(res);
              return;
            }
            setResults(res.data.results);
            setSummary(res.data.summary);
            setStep("preview");
          } finally {
            setBusy(null);
          }
        });
      },
      error: () => toast.error(UNREADABLE_FILE_MESSAGE),
    });
  }

  function handleCommit() {
    setBusy("commit");
    startTransition(async () => {
      try {
        const res = await callAction(() =>
          commitLearnerImport({
            gradeLevelId,
            rows: rawRows,
            allowDuplicates,
          })
        );
        if (!res.ok) {
          toastFailure(res);
          return;
        }
        setCommitStats({
          imported: res.data.imported,
          skippedInvalid: res.data.skippedInvalid,
          skippedDuplicate: res.data.skippedDuplicate,
        });
        setResults(res.data.results);
        setStep("done");
        toast.success(`Imported ${res.data.imported} learner(s)`);
      } finally {
        setBusy(null);
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href={`/teacher/learners?grade=${gradeLevelId}`}>
            <ArrowLeft className="h-4 w-4" /> Back to {gradeLabel}
          </Link>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleTemplate}
          loading={busy === "template"}
          loadingText="Preparing…"
          disabled={pending}
        >
          <Download className="h-4 w-4" /> Download CSV template
        </Button>
      </div>

      {step === "upload" && (
        <Card>
          <CardHeader>
            <CardTitle>Import learners</CardTitle>
            <CardDescription>
              Upload a CSV matching Section A + B fields for {gradeLabel}. Valid rows are
              imported; invalid rows are reported and skipped (not all-or-nothing).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-muted/30 px-6 py-10 text-center hover:bg-muted/50">
              <FileUp className="h-8 w-8 text-muted-foreground" />
              <span className="text-sm font-medium">Choose CSV file</span>
              <span className="text-xs text-muted-foreground">
                Headers: {LEARNER_CSV_HEADERS.join(", ")}
              </span>
              <span className="text-xs text-muted-foreground">
                Up to {MAX_IMPORT_ROWS} rows per file. CSV (UTF-8) only.
              </span>
              <input
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
                disabled={pending}
              />
            </label>
            {busy === "parse" && (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Validating {rawRows.length} row{rawRows.length === 1 ? "" : "s"}…
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {step === "preview" && (
        <Card>
          <CardHeader>
            <CardTitle>Preview</CardTitle>
            <CardDescription>
              {summary.valid} valid · {summary.invalid} invalid ·{" "}
              {summary.duplicateWarnings} duplicate warning(s)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-2">
              <Checkbox
                id="allowDup"
                checked={allowDuplicates}
                onCheckedChange={(v) => setAllowDuplicates(v === true)}
              />
              <Label htmlFor="allowDup" className="text-sm font-normal">
                Import rows flagged as possible duplicates (same school name + age)
              </Label>
            </div>

            <div className="overflow-hidden rounded-lg border">
              <Table stickyHeader density="compact" containerClassName="max-h-[420px]">
                <TableHeader>
                  <TableRow>
                    <TableHead numeric className="w-16">Row</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Name / errors</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {results.map((r) => (
                    <TableRow key={r.rowNumber}>
                      <TableCell numeric>{r.rowNumber}</TableCell>
                      <TableCell>
                        {r.ok ? (
                          r.duplicateWarning ? (
                            <Badge variant="secondary">Duplicate?</Badge>
                          ) : r.sectionWarning ? (
                            <Badge variant="secondary">Section?</Badge>
                          ) : (
                            <Badge>Valid</Badge>
                          )
                        ) : (
                          <Badge variant="destructive">Error</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">
                        {r.ok ? (
                          <span>
                            {r.data.firstName} {r.data.lastName}, age {r.data.age}
                            {r.data.sectionName ? ` · ${r.data.sectionName}` : ""}
                            {r.sectionWarning ? (
                              <span className="mt-0.5 block text-xs text-warning-800 dark:text-warning-300">
                                {r.sectionWarning}
                              </span>
                            ) : null}
                          </span>
                        ) : (
                          <span className="text-destructive">
                            {r.rawPreview ? `${r.rawPreview}: ` : ""}
                            {r.errors.join("; ")}
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setStep("upload");
                  setResults([]);
                  setRawRows([]);
                }}
                disabled={pending}
              >
                Choose another file
              </Button>
              <Button
                type="button"
                onClick={handleCommit}
                loading={busy === "commit"}
                loadingText="Importing…"
                disabled={pending || validCount === 0}
              >
                {`Import ${validCount} valid row(s)`}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === "done" && commitStats && (
        <Card>
          <CardHeader>
            <CardTitle ref={doneHeadingRef} tabIndex={-1} className="outline-none">
              Import complete
            </CardTitle>
            <CardDescription>
              Imported {commitStats.imported} · skipped invalid{" "}
              {commitStats.skippedInvalid} · skipped duplicates{" "}
              {commitStats.skippedDuplicate}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {skippedRows.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium">
                  {skippedRows.length} row{skippedRows.length === 1 ? "" : "s"} did not import
                </p>
                <div className="overflow-hidden rounded-lg border">
                  <Table stickyHeader density="compact" containerClassName="max-h-[320px]">
                    <caption className="sr-only">
                      {skippedRows.length} row{skippedRows.length === 1 ? "" : "s"} did not import
                    </caption>
                    <TableHeader>
                      <TableRow>
                        <TableHead numeric className="w-16">Row</TableHead>
                        <TableHead>Name</TableHead>
                        <TableHead>Reason</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {skippedRows.map((s) => (
                        <TableRow key={s.rowNumber}>
                          <TableCell numeric>{s.rowNumber}</TableCell>
                          <TableCell className="text-sm">{s.name || <NoValue />}</TableCell>
                          <TableCell className="text-sm text-destructive">{s.reason}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={handleDownloadSkipped}>
                  <Download className="h-4 w-4" /> Download skipped rows as CSV
                </Button>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link href={`/teacher/learners?grade=${gradeLevelId}`}>View learners</Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setStep("upload");
                setResults([]);
                setRawRows([]);
                setCommitStats(null);
              }}
            >
              Import another file
            </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
