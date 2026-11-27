import "server-only";
import { AppError } from "@/lib/errors/app-error";
import { GENDER_LABELS } from "@/lib/constants/enum-labels";
import type { LearnerHubRow } from "@/lib/admin/management";

/**
 * The pieces every "Export to Excel" in a list toolbar shares: the row cap,
 * the batch size, reading every page of a list, and writing one sheet. Kept
 * out of the `"use server"` action files, which may only export actions.
 */

/** The most rows one export carries; a wider list asks for a filter first. */
export const EXPORT_ROW_CAP = 50_000;
/** Rows read per query while building the file. */
export const BATCH = 2_000;

export type Sheet = { headers: string[]; rows: (string | number)[][] };

export async function toXlsx(sheetName: string, sheet: Sheet): Promise<string> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(sheetName);
  ws.addRow(sheet.headers).font = { bold: true };
  for (const row of sheet.rows) ws.addRow(row);
  ws.views = [{ state: "frozen", ySplit: 1 }];
  ws.columns.forEach((col, i) => {
    const longest = Math.max(
      sheet.headers[i]?.length ?? 0,
      ...sheet.rows.slice(0, 500).map((r) => String(r[i] ?? "").length)
    );
    col.width = Math.min(48, Math.max(10, longest + 2));
  });
  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf).toString("base64");
}

/** Plain strings only: the page's search params, as the toolbar sends them. */
export function cleanParams(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== "object") return {};
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "string" && key.length <= 40 && value.length <= 200) out[key] = value;
  }
  return out;
}

/**
 * Every row of a paged list, `BATCH` at a time. Throws `EXPORT_TOO_MANY_ROWS`
 * when the list is wider than `EXPORT_ROW_CAP`. `noun` names the rows in that error.
 */
export async function readAllPages<R>(
  page: (skip: number, take: number) => Promise<{ rows: R[]; totalCount: number }>,
  noun: string
): Promise<R[]> {
  const first = await page(0, BATCH);
  if (first.totalCount > EXPORT_ROW_CAP) {
    throw new AppError("EXPORT_TOO_MANY_ROWS", { detail: `${first.totalCount} ${noun}` });
  }
  const all = [...first.rows];
  for (let skip = BATCH; skip < first.totalCount; skip += BATCH) {
    all.push(...(await page(skip, BATCH)).rows);
  }
  return all;
}

/** The learner list's sheet: the table's columns, programs spelled out. */
export function learnerSheet(rows: LearnerHubRow[], opts: { school: boolean }): Sheet {
  return {
    headers: ["Name", "Sex", "Grade", "Section", ...(opts.school ? ["School"] : []), "ARAL", "IP", "Removed"],
    rows: rows.map((r) => [
      r.listingName,
      GENDER_LABELS[r.gender],
      r.gradeLabel,
      r.sectionName ?? "",
      ...(opts.school ? [r.school.name] : []),
      r.isAral ? "Yes" : "No",
      r.isIp ? "Yes" : "No",
      r.archived ? "Yes" : "No",
    ]),
  };
}
