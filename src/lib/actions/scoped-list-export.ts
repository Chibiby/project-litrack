"use server";

import { requireSchoolUser } from "@/lib/auth/session";
import { requireAdminScope } from "@/lib/auth/district-scope";
import { writeAudit, AUDIT_ACTIONS } from "@/lib/audit";
import { action } from "@/lib/errors/action";
import {
  getDistrictLearnersPage,
  getDistrictTeachersPage,
  getSchoolLearnersPage,
  parseLearnersHubParams,
  parseSchoolLearnersParams,
  parseTeachersParams,
  type LearnersHubSearchParams,
  type PeopleSearchParams,
} from "@/lib/admin/management";
import { districtListContext } from "@/lib/district/management";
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
