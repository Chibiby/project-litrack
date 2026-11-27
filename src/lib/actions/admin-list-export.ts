"use server";

import { requireUser } from "@/lib/auth/session";
import { writeAudit, AUDIT_ACTIONS } from "@/lib/audit";
import { action } from "@/lib/errors/action";
import { AppError } from "@/lib/errors/app-error";
import {
  getDistrictAdminsPage,
  getLearnersHubPage,
  getSchoolHeadsPage,
  getTeachersPage,
  parseDistrictAdminsParams,
  parseLearnersHubParams,
  parseSchoolHeadsParams,
  parseTeachersParams,
  type LearnersHubSearchParams,
  type PeopleSearchParams,
} from "@/lib/admin/management";
import { getSchoolsListPage, parseSchoolsListParams } from "@/lib/cache/schools-list";
import { GENDER_LABELS } from "@/lib/constants/enum-labels";
import { formatLocalDateKey } from "@/lib/date-keys";

/** The most rows one export carries; a wider list asks for a filter first. */
const EXPORT_ROW_CAP = 50_000;
/** Rows read per query while building the file. */
const BATCH = 2_000;

type Sheet = { headers: string[]; rows: (string | number)[][] };

async function toXlsx(sheetName: string, sheet: Sheet): Promise<string> {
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
function cleanParams(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== "object") return {};
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "string" && key.length <= 40 && value.length <= 200) out[key] = value;
  }
  return out;
}

/**
 * The admin Learners list as filtered on screen — its tab, filters, search
 * and sort — every page of it, as one Excel sheet.
 */
export const exportAdminLearnersList = action(
  "exportAdminLearnersList",
  async (raw: unknown) => {
    const user = await requireUser("SUPER_ADMIN");
    const sp = cleanParams(raw) as LearnersHubSearchParams;
    const base = parseLearnersHubParams({ ...sp, page: "1" }, BATCH);
    const params = { ...base, tab: base.tab ?? "all" };

    const first = await getLearnersHubPage({ ...params, skip: 0, take: BATCH });
    if (first.totalCount > EXPORT_ROW_CAP) {
      throw new AppError("EXPORT_TOO_MANY_ROWS", { detail: `${first.totalCount} learners` });
    }
    const all = [...first.rows];
    for (let skip = BATCH; skip < first.totalCount; skip += BATCH) {
      const page = await getLearnersHubPage({ ...params, skip, take: BATCH });
      all.push(...page.rows);
    }

    const base64 = await toXlsx("Learners", {
      headers: ["Name", "Sex", "Grade", "Section", "School", "ARAL", "IP", "Removed"],
      rows: all.map((r) => [
        r.listingName,
        GENDER_LABELS[r.gender],
        r.gradeLabel,
        r.sectionName ?? "",
        r.school.name,
        r.isAral ? "Yes" : "No",
        r.isIp ? "Yes" : "No",
        r.archived ? "Yes" : "No",
      ]),
    });

    await writeAudit({
      userId: user.id,
      action: AUDIT_ACTIONS.EXPORT_LEARNERS_EXCEL,
      resource: "Learner",
      metadata: { source: "admin-learners-list", tab: params.tab, rows: all.length },
    });

    return {
      ok: true as const,
      data: { base64, filename: `learners-${formatLocalDateKey(new Date())}.xlsx` },
    };
  },
  { verb: "export the learner list" }
);

/** The admin Teachers list as filtered on screen, every page, as one Excel sheet. */
export const exportAdminTeachersList = action(
  "exportAdminTeachersList",
  async (raw: unknown) => {
    const user = await requireUser("SUPER_ADMIN");
    const sp = cleanParams(raw) as PeopleSearchParams;
    const params = parseTeachersParams({ ...sp, page: "1" }, BATCH);

    const first = await getTeachersPage({ ...params, skip: 0, take: BATCH });
    if (first.totalCount > EXPORT_ROW_CAP) {
      throw new AppError("EXPORT_TOO_MANY_ROWS", { detail: `${first.totalCount} teachers` });
    }
    const all = [...first.rows];
    for (let skip = BATCH; skip < first.totalCount; skip += BATCH) {
      const page = await getTeachersPage({ ...params, skip, take: BATCH });
      all.push(...page.rows);
    }

    const base64 = await toXlsx("Teachers", {
      headers: ["Name", "Sign-in", "School", "School ID", "Designation", "Status"],
      rows: all.map((r) => [
        r.listingName,
        r.signIn.kind === "email" && r.signIn.synthetic ? "" : r.signIn.value,
        r.school?.name ?? "",
        r.school?.schoolIdCode ?? "",
        r.designation ?? "",
        r.approvalStatus === "PENDING"
          ? "Pending approval"
          : r.approvalStatus === "REJECTED"
            ? "Declined"
            : r.isActive
              ? "Active"
              : "Inactive",
      ]),
    });

    await writeAudit({
      userId: user.id,
      action: AUDIT_ACTIONS.TEACHER_LIST_EXPORT,
      resource: "User",
      metadata: { source: "admin-teachers-list", tab: params.tab ?? "all", rows: all.length },
    });

    return {
      ok: true as const,
      data: { base64, filename: `teachers-${formatLocalDateKey(new Date())}.xlsx` },
    };
  },
  { verb: "export the teacher list" }
);

/** The admin School Heads list as filtered on screen, every page, as one Excel sheet. */
export const exportAdminSchoolHeadsList = action(
  "exportAdminSchoolHeadsList",
  async (raw: unknown) => {
    const user = await requireUser("SUPER_ADMIN");
    const sp = cleanParams(raw) as PeopleSearchParams;
    const params = parseSchoolHeadsParams({ ...sp, page: "1" }, BATCH);

    const first = await getSchoolHeadsPage({ ...params, skip: 0, take: BATCH });
    if (first.totalCount > EXPORT_ROW_CAP) {
      throw new AppError("EXPORT_TOO_MANY_ROWS", { detail: `${first.totalCount} School Heads` });
    }
    const all = [...first.rows];
    for (let skip = BATCH; skip < first.totalCount; skip += BATCH) {
      const page = await getSchoolHeadsPage({ ...params, skip, take: BATCH });
      all.push(...page.rows);
    }

    const base64 = await toXlsx("School Heads", {
      headers: ["Name", "Sign-in", "School", "School ID", "Status", "Must change password"],
      rows: all.map((r) => [
        r.listingName,
        r.signIn.kind === "email" && r.signIn.synthetic ? "" : r.signIn.value,
        r.school?.name ?? "",
        r.school?.schoolIdCode ?? "",
        r.isActive ? "Active" : "Inactive",
        r.mustChangePassword ? "Yes" : "No",
      ]),
    });

    await writeAudit({
      userId: user.id,
      action: AUDIT_ACTIONS.SCHOOL_HEAD_LIST_EXPORT,
      resource: "User",
      metadata: { source: "admin-school-heads-list", rows: all.length },
    });

    return {
      ok: true as const,
      data: { base64, filename: `school-heads-${formatLocalDateKey(new Date())}.xlsx` },
    };
  },
  { verb: "export the School Head list" }
);

/** The admin District Admins list as filtered on screen, every page, as one Excel sheet. */
export const exportAdminDistrictAdminsList = action(
  "exportAdminDistrictAdminsList",
  async (raw: unknown) => {
    const user = await requireUser("SUPER_ADMIN");
    const sp = cleanParams(raw) as PeopleSearchParams;
    const params = parseDistrictAdminsParams({ ...sp, page: "1" }, BATCH);

    const first = await getDistrictAdminsPage({ ...params, skip: 0, take: BATCH });
    if (first.totalCount > EXPORT_ROW_CAP) {
      throw new AppError("EXPORT_TOO_MANY_ROWS", { detail: `${first.totalCount} district admins` });
    }
    const all = [...first.rows];
    for (let skip = BATCH; skip < first.totalCount; skip += BATCH) {
      const page = await getDistrictAdminsPage({ ...params, skip, take: BATCH });
      all.push(...page.rows);
    }

    const base64 = await toXlsx("District Admins", {
      headers: ["Name", "Sign-in", "Districts", "Status", "Must change password"],
      rows: all.map((r) => [
        r.listingName,
        r.signIn.kind === "email" && r.signIn.synthetic ? "" : r.signIn.value,
        (r.districtAdminDistricts ?? []).join(", "),
        r.isActive ? "Active" : "Inactive",
        r.mustChangePassword ? "Yes" : "No",
      ]),
    });

    await writeAudit({
      userId: user.id,
      action: AUDIT_ACTIONS.DISTRICT_ADMIN_LIST_EXPORT,
      resource: "User",
      metadata: { source: "admin-district-admins-list", rows: all.length },
    });

    return {
      ok: true as const,
      data: { base64, filename: `district-admins-${formatLocalDateKey(new Date())}.xlsx` },
    };
  },
  { verb: "export the district admin list" }
);

/**
 * The admin Schools list as filtered on screen, every page, as one Excel sheet.
 * School names, codes and counts only — no personal data — so no audit row
 * (the audit log keeps security records only).
 */
export const exportAdminSchoolsList = action(
  "exportAdminSchoolsList",
  async (raw: unknown) => {
    await requireUser("SUPER_ADMIN");
    const sp = cleanParams(raw);
    const params = parseSchoolsListParams({ ...sp, page: "1" }, BATCH);

    const first = await getSchoolsListPage({ ...params, skip: 0, take: BATCH });
    if (first.totalCount > EXPORT_ROW_CAP) {
      throw new AppError("EXPORT_TOO_MANY_ROWS", { detail: `${first.totalCount} schools` });
    }
    const all = [...first.rows];
    for (let skip = BATCH; skip < first.totalCount; skip += BATCH) {
      const page = await getSchoolsListPage({ ...params, skip, take: BATCH, page: skip / BATCH + 1 });
      all.push(...page.rows);
    }

    const base64 = await toXlsx("Schools", {
      headers: ["School", "School ID", "Region", "Division", "Users", "Learners", "Status"],
      rows: all.map((r) => [
        r.name,
        r.schoolIdCode,
        r.region ?? "",
        r.division ?? "",
        r.users,
        r.learners,
        r.isActive ? "Active" : "Inactive",
      ]),
    });

    return {
      ok: true as const,
      data: { base64, filename: `schools-${formatLocalDateKey(new Date())}.xlsx` },
    };
  },
  { verb: "export the school list" }
);
