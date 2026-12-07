"use server";

import { requireSchoolUser } from "@/lib/auth/session";
import { requireAdminScope } from "@/lib/auth/district-scope";
import { writeAudit, AUDIT_ACTIONS } from "@/lib/audit";
import { action } from "@/lib/errors/action";
import {
  getDistrictLearnersPage,
  getDistrictSchoolHeadsPage,
  getDistrictTeachersPage,
  getSchoolLearnersPage,
  parseLearnersHubParams,
  parseSchoolLearnersParams,
  parseSchoolHeadsParams,
  parseTeachersParams,
  type LearnersHubSearchParams,
  type PeopleSearchParams,
} from "@/lib/admin/management";
import { districtListContext } from "@/lib/district/management";
import { getDistrictSchoolsPage } from "@/lib/district/schools-list";
import { parseSchoolsListParams } from "@/lib/cache/schools-list";
import { formatLocalDateKey } from "@/lib/date-keys";
import { BATCH, cleanParams, learnerSheet, readAllPages, toXlsx } from "@/lib/export/list-sheet";

/**
 * "Export to Excel" for the School Head's and the district admin's lists. The
 * scope never comes from the request: the School Head's school is the
 * session's, the district admin's schools are `requireAdminScope`'s, and a
 * district or school in the params only narrows inside that fence (the same
 * `districtListContext` the page uses).
 */

const fileName = (what: string) => `${what}-${formatLocalDateKey(new Date())}.xlsx`;

/** The School Head's Learners list as filtered on screen, every page, one sheet. */
export const exportSchoolLearnersList = action(
  "exportSchoolLearnersList",
  async (raw: unknown) => {
    const user = await requireSchoolUser("SCHOOL_HEAD");
    const sp = cleanParams(raw) as LearnersHubSearchParams;
    const base = parseSchoolLearnersParams({ ...sp, page: "1" }, user.schoolId, BATCH);
    const params = { ...base, tab: base.tab ?? "all" };

    const all = await readAllPages(
      (skip, take) => getSchoolLearnersPage(user.schoolId, { ...params, skip, take }),
      "learners"
    );
    const base64 = await toXlsx("Learners", learnerSheet(all, { school: false }));

    await writeAudit({
      userId: user.id,
      schoolId: user.schoolId,
      action: AUDIT_ACTIONS.EXPORT_LEARNERS_EXCEL,
      resource: "Learner",
      metadata: { source: "school-head-learners-list", tab: params.tab, rows: all.length },
    });
    return { ok: true as const, data: { base64, filename: fileName("learners") } };
  },
  { verb: "export the learner list" }
);

/** The district admin's Learners list as filtered on screen, every page, one sheet. */
export const exportDistrictLearnersList = action(
  "exportDistrictLearnersList",
  async (raw: unknown) => {
    const { user, scope } = await requireAdminScope();
    const sp = cleanParams(raw) as LearnersHubSearchParams;
    const ctx = await districtListContext(scope, { district: sp.district, schoolId: sp.schoolId });
    const base = parseLearnersHubParams(
      { ...sp, page: "1", district: ctx.district, schoolId: ctx.schoolId },
      BATCH
    );
    const params = { ...base, tab: base.tab ?? "all" };

    const all = await readAllPages(
      (skip, take) => getDistrictLearnersPage(ctx.districts, { ...params, skip, take }),
      "learners"
    );
    const base64 = await toXlsx("Learners", learnerSheet(all, { school: true }));

    await writeAudit({
      userId: user.id,
      action: AUDIT_ACTIONS.EXPORT_LEARNERS_EXCEL,
      resource: "Learner",
      metadata: { source: "district-learners-list", tab: params.tab, rows: all.length },
    });
    return { ok: true as const, data: { base64, filename: fileName("learners") } };
  },
  { verb: "export the learner list" }
);

/** The district admin's Teachers list as filtered on screen, every page, one sheet. No sign-in or contact column. */
export const exportDistrictTeachersList = action(
  "exportDistrictTeachersList",
  async (raw: unknown) => {
    const { user, scope } = await requireAdminScope();
    const sp = cleanParams(raw) as PeopleSearchParams;
    const ctx = await districtListContext(scope, { district: sp.district, schoolId: sp.schoolId });
    const parsed = parseTeachersParams({ ...sp, page: "1", district: ctx.district, schoolId: ctx.schoolId }, BATCH);
    const params = { ...parsed, section: ctx.schoolId ? parsed.section : undefined };

    const all = await readAllPages(
      (skip, take) => getDistrictTeachersPage(ctx.districts, { ...params, skip, take }),
      "teachers"
    );
    const base64 = await toXlsx("Teachers", {
      headers: ["Name", "School", "Designation", "Advisory", "Status"],
      rows: all.map((r) => [
        r.listingName,
        r.school?.name ?? "",
        r.designation ?? "",
        r.advisoryMode === "FLOATING" ? "Floating" : r.advisory.join(", "),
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
      metadata: { source: "district-teachers-list", tab: params.tab ?? "all", rows: all.length },
    });
    return { ok: true as const, data: { base64, filename: fileName("teachers") } };
  },
  { verb: "export the teacher list" }
);

/** The district admin's School Heads list as filtered on screen, every page, one sheet. No sign-in or contact column. */
export const exportDistrictSchoolHeadsList = action(
  "exportDistrictSchoolHeadsList",
  async (raw: unknown) => {
    const { user, scope } = await requireAdminScope();
    const sp = cleanParams(raw) as PeopleSearchParams;
    const ctx = await districtListContext(scope, { district: sp.district, schoolId: sp.schoolId });
    const params = parseSchoolHeadsParams({ ...sp, page: "1", district: ctx.district, schoolId: ctx.schoolId }, BATCH);

    const all = await readAllPages(
      (skip, take) => getDistrictSchoolHeadsPage(ctx.districts, { ...params, skip, take }),
      "School Heads"
    );
    const base64 = await toXlsx("School Heads", {
      headers: ["Name", "School", "School ID", "District", "Last sign-in", "Status"],
      rows: all.map((r) => [
        r.listingName,
        r.school?.name ?? "",
        r.school?.schoolIdCode ?? "",
        r.school?.district ?? "",
        r.lastLoginAt ? formatLocalDateKey(r.lastLoginAt) : "Never",
        r.isActive ? "Active" : "Inactive",
      ]),
    });

    await writeAudit({
      userId: user.id,
      action: AUDIT_ACTIONS.SCHOOL_HEAD_LIST_EXPORT,
      resource: "User",
      metadata: { source: "district-school-heads-list", rows: all.length },
    });
    return { ok: true as const, data: { base64, filename: fileName("school-heads") } };
  },
  { verb: "export the School Head list" }
);

/** The district admin's Schools list as filtered on screen, every page, one sheet. */
export const exportDistrictSchoolsList = action(
  "exportDistrictSchoolsList",
  async (raw: unknown) => {
    const { scope } = await requireAdminScope();
    const sp = cleanParams(raw);
    // One read: the district list is the admin's own schools, already capped by scope.
    const params = parseSchoolsListParams({ ...sp, page: "1" }, Number.MAX_SAFE_INTEGER);
    const { rows } = await getDistrictSchoolsPage(scope, params);
    const base64 = await toXlsx("Schools", {
      headers: ["School", "School ID", "District", "Users", "Learners", "Status"],
      rows: rows.map((r) => [
        r.name,
        r.schoolIdCode,
        r.district ?? "",
        r.users,
        r.learners,
        r.isActive ? "Active" : "Inactive",
      ]),
    });
    return { ok: true as const, data: { base64, filename: fileName("schools") } };
  },
  { verb: "export the school list" }
);
