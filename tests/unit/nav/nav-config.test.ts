import { describe, expect, it } from "vitest";
import {
  ARAL_BOSY_HREF,
  ARAL_MOSY_HREF,
  flattenNavGroups,
  getNavGroups,
  resolveActiveHref,
  resolveActiveItemId,
  resolvePageTitle,
  type NavGrade,
  type NavGroup,
} from "@/lib/nav/nav-config";

const oneAral = [{ id: "g1", label: "Grade 3", hasAral: true }];
const twoAral = [
  { id: "g1", label: "Grade 3", hasAral: true },
  { id: "g2", label: "Grade 4", hasAral: true },
];

describe("getNavGroups — teacher", () => {
  it("splits nav into the menu, Reports and ARAL program", () => {
    const groups = getNavGroups("TEACHER", oneAral);
    expect(groups.map((g) => g.label)).toEqual([undefined, "Reports", "ARAL program"]);
    expect(groups[0].items.map((i) => i.label)).toEqual(["Dashboard", "Learners"]);
    // Owner order 2026-12-10: what the teacher turns in, then Export.
    expect(groups[1].items.map((i) => i.label)).toEqual([
      "Term Grades",
      "BOSY",
      "MOSY",
      "LLC",
      "Export",
    ]);
    expect(groups[2].items.map((i) => i.label)).toEqual([
      "Weekly Attendance",
      "Monthly Reading Level",
      "ARAL Profiling",
    ]);
  });

  it("shows LLC to every teacher, locked until one is assigned English or Filipino", () => {
    const llc = (hasSubjects: boolean) =>
      getNavGroups("TEACHER", oneAral, { hasSubjects })[1].items.find((i) => i.id === "teacher-llc");
    expect(llc(false)?.unavailable).toEqual({
      pill: "Not assigned",
      reason: "for teachers assigned English or Filipino",
    });
    expect(llc(true)?.unavailable).toBeUndefined();
  });

  it("puts LLC Report between MOSY and Export for a teacher with a subject", () => {
    const groups = getNavGroups("TEACHER", oneAral, { hasSubjects: true });
    expect(groups[1].items.map((i) => i.label)).toEqual([
      "Term Grades",
      "BOSY",
      "MOSY",
      "LLC",
      "Export",
    ]);
  });

  it("has one BOSY then one MOSY Report row directly after Term Grades, never grade-scoped", () => {
    for (const grades of [[], oneAral, twoAral, undefined] as (NavGrade[] | undefined)[]) {
      const groups = getNavGroups("TEACHER", grades);
      const ids = groups[1].items.map((item) => item.id);
      expect(ids.indexOf("teacher-aral-bosy")).toBe(ids.indexOf("teacher-terms-reports") + 1);
      expect(ids.indexOf("teacher-aral-mosy")).toBe(ids.indexOf("teacher-aral-bosy") + 1);
      expect(resolveActiveItemId(ARAL_BOSY_HREF, flattenNavGroups(groups))).toBe("teacher-aral-bosy");
      const row = groups[1].items.find((item) => item.id === "teacher-aral-mosy");
      expect(row?.label).toBe("MOSY");
      expect(row?.href).toBe(ARAL_MOSY_HREF);
      expect(ARAL_MOSY_HREF).toBe("/teacher/aral/mosy");
      const items = flattenNavGroups(groups);
      expect(resolveActiveItemId(ARAL_MOSY_HREF, items)).toBe("teacher-aral-mosy");
    }
  });

  it("has one ARAL Profiling row under ARAL Program, never grade-scoped", () => {
    // One page lists every ARAL learner the teacher teachers across grades, so the
    // href does not change with the grade payload and never collapses onto the
    // /teacher/aral picker. The old Learner Profiling row stays gone.
    for (const grades of [[], oneAral, twoAral, undefined] as (NavGrade[] | undefined)[]) {
      const groups = getNavGroups("TEACHER", grades);
      const row = groups[2].items.find((item) => item.id === "teacher-aral-profiling");
      expect(row?.href).toBe("/teacher/aral/profiling");
      const items = flattenNavGroups(groups);
      expect(items.find((item) => item.id === "teacher-learner-profiling")).toBeUndefined();
      expect(resolveActiveItemId("/teacher/aral/profiling", items)).toBe("teacher-aral-profiling");
    }
  });

  it("parks nothing in the teacher nav on an href another item already serves", () => {
    // The property this case has always been about: no row announces a route that
    // a different row actually owns. It used to hold because the one `soon` item
    // was the term report sitting on the live /teacher/reports href; now it holds
    // because the term report shipped and NOTHING in the tree is parked at all.
    // Stated as an empty filter rather than deleted, because a future `soon` row
    // dropped in on top of a live href is the same bug wearing new clothes.
    const items = flattenNavGroups(getNavGroups("TEACHER", oneAral));
    expect(items.filter((i) => i.soon).map((i) => i.id)).toEqual([]);

    // With exactly one ARAL grade every row deep-links, so each owns a distinct
    // route and no two can compete for the highlight or the header title.
    const hrefs = items.map((i) => i.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);

    // Named because these are the two hrefs the term report has wrongly held:
    // /teacher/reports (the parked state) and /teacher/aral (the aralHref
    // regression, covered in its own describe below).
    const terms = items.find((i) => i.id === "teacher-terms-reports");
    expect(terms?.href).toBe("/teacher/terms-reports");
    expect(terms?.soon).toBeUndefined();
    // Live for an ordinary DepEd adviser: no inert treatment on the default path.
    expect(terms?.unavailable).toBeUndefined();
  });

  it("deep-links ARAL items to the single ARAL grade", () => {
    const [, , aral] = getNavGroups("TEACHER", oneAral);
    expect(aral.items[0].href).toBe("/teacher/aral/g1/attendance");
    expect(aral.items[1].href).toBe("/teacher/aral/g1/reading-level");
  });

  it("opens Weekly Attendance on every grade, and Reading Level on the first, when there are several", () => {
    // Each row must open its own page, not the ARAL Program picker. Weekly
    // Attendance defaults to all grades at once; Reading Level switches grades
    // in place from the first.
    const [, , aral] = getNavGroups("TEACHER", twoAral);
    expect(aral.items[0].href).toBe("/teacher/aral/attendance");
    expect(aral.items[1].href).toBe("/teacher/aral/g1/reading-level");
  });

  it("keeps Weekly Attendance lit on the all-grades page", () => {
    const items = flattenNavGroups(getNavGroups("TEACHER", twoAral));
    expect(resolveActiveItemId("/teacher/aral/attendance", items)).toBe("teacher-aral-attendance");
  });

  it("keeps each ARAL row lit on every grade's copy of its page", () => {
    const items = flattenNavGroups(getNavGroups("TEACHER", twoAral));
    expect(resolveActiveItemId("/teacher/aral/g2/attendance", items)).toBe("teacher-aral-attendance");
    expect(resolveActiveItemId("/teacher/aral/g2/reading-level", items)).toBe("teacher-aral-reading-level");
  });

  it("falls back to the grade picker only when there is no ARAL grade", () => {
    for (const grades of [[], undefined]) {
      const [, , aral] = getNavGroups("TEACHER", grades);
      expect(aral.items[0].href).toBe("/teacher/aral");
      expect(aral.items[1].href).toBe("/teacher/aral");
    }
  });

  it("keeps Learners when no options are passed at all", () => {
    // The third argument defaults, so every existing two-arg caller must keep
    // the full menu — hiding a page from an ordinary teacher would be worse
    // than showing a volunteer one extra link.
    const [menu] = getNavGroups("TEACHER", oneAral);
    expect(menu.items.map((i) => i.id)).toContain("teacher-learners");
    const [explicit] = getNavGroups("TEACHER", oneAral, { isAralVolunteer: false });
    expect(explicit.items.map((i) => i.id)).toContain("teacher-learners");
  });

  it("leaves Learners fully live for an ordinary DepEd adviser", () => {
    // Fail-open is the priority: the volunteer branch must be strictly additive.
    // An `unavailable` key leaking onto the default path would make the sidebar
    // render an inert div with no href for the one role that owns the roster, and
    // every resolver would stop titling/highlighting /teacher/learners.
    for (const groups of [
      getNavGroups("TEACHER", oneAral),
      getNavGroups("TEACHER", oneAral, {}),
      getNavGroups("TEACHER", oneAral, { isAralVolunteer: false }),
    ]) {
      const learners = flattenNavGroups(groups).find((i) => i.id === "teacher-learners");
      expect(learners?.href).toBe("/teacher/learners");
      expect(learners?.unavailable).toBeUndefined();
      // Still owns its route, which is what makes it a real link in the sidebar.
      expect(resolveActiveItemId("/teacher/learners", flattenNavGroups(groups))).toBe(
        "teacher-learners"
      );
    }
  });
});

describe("getNavGroups — ARAL volunteer", () => {
  const volunteer = () => getNavGroups("TEACHER", oneAral, { isAralVolunteer: true });

  it("is Dashboard and ARAL Program only — no Advisory, no Analytics", () => {
    // A Non-DepEd ARAL Volunteer tutors ARAL learners and nothing else, so the
    // advisory rows (roster, End of Terms, BOSY, MOSY) and advisory Reports are
    // not in their menu at all.
    const groups = volunteer();
    expect(groups.map((g) => g.label)).toEqual([undefined, "ARAL program"]);
    expect(groups[1].items.map((i) => i.label)).toEqual([
      "Weekly Attendance",
      "Monthly Reading Level",
      "ARAL Profiling",
    ]);
    expect(groups[1].items[0].href).toBe("/teacher/aral/g1/attendance");
  });

  it("has no row aimed at an advisory page and no inert rows", () => {
    const items = flattenNavGroups(volunteer());
    const ids = items.map((i) => i.id);
    for (const gone of ["teacher-learners", "teacher-terms-reports", "teacher-aral-bosy", "teacher-aral-mosy", "teacher-reports"]) {
      expect(ids).not.toContain(gone);
    }
    expect(items.filter((i) => i.unavailable || i.soon)).toEqual([]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("lights the ARAL rows on their own pages", () => {
    const items = flattenNavGroups(volunteer());
    expect(resolveActiveItemId("/teacher", items)).toBe("teacher-dashboard");
    expect(resolveActiveItemId("/teacher/aral/profiling", items)).toBe("teacher-aral-profiling");
  });
});
describe("getNavGroups — the term report's href", () => {
  /** Every grade payload the sidebar can hand in, including the fallback ones. */
  const payloads: [string, NavGrade[] | undefined][] = [
    ["zero grades", []],
    ["one ARAL grade", oneAral],
    ["two ARAL grades", twoAral],
    ["no grade argument at all", undefined],
  ];

  const termsRow = (grades: NavGrade[] | undefined) =>
    flattenNavGroups(getNavGroups("TEACHER", grades)).find(
      (i) => i.id === "teacher-terms-reports"
    );

  for (const [name, grades] of payloads) {
    it(`points at the static resolver with ${name}`, () => {
      // A plain string, not a function of the grade payload. The resolver page
      // does the advisory lookup the sidebar's cached grade list cannot.
      expect(termsRow(grades)?.href).toBe("/teacher/terms-reports");
    });
  }

  it("does not follow the ARAL rows into their picker fallback", () => {
    // The zero- and two-grade cases ARE the bug: `aralHref` collapses to
    // /teacher/aral for both, so if the term report were built the same way it
    // would land on a live route it does not own. Assert the ARAL rows really do
    // fall back here, otherwise this case could pass for the wrong reason.
    for (const grades of [[], undefined] as (NavGrade[] | undefined)[]) {
      const groups = getNavGroups("TEACHER", grades);
      expect(groups[2].items.map((i) => i.href)).toEqual([
        "/teacher/aral",
        "/teacher/aral",
        "/teacher/aral/profiling",
      ]);
      expect(termsRow(grades)?.href).toBe("/teacher/terms-reports");
      expect(termsRow(grades)?.href).not.toBe("/teacher/aral");
    }
  });

  it("never steals the ARAL picker's highlight", () => {
    for (const [, grades] of payloads) {
      const items = flattenNavGroups(getNavGroups("TEACHER", grades));
      expect(resolveActiveItemId("/teacher/aral", items)).not.toBe(
        "teacher-terms-reports"
      );
    }

    // Spelled out per payload, so a regression cannot be masked by "some other
    // row won". With Learner Profiling gone the picker route falls to the first
    // ARAL row whenever those collapse onto it.
    for (const grades of [[], undefined] as (NavGrade[] | undefined)[]) {
      const items = flattenNavGroups(getNavGroups("TEACHER", grades));
      expect(resolveActiveItemId("/teacher/aral", items)).toBe(
        "teacher-aral-attendance"
      );
    }
    expect(
      resolveActiveItemId("/teacher/aral", flattenNavGroups(getNavGroups("TEACHER", twoAral)))
    ).toBe("teacher-dashboard");
    // With exactly one ARAL grade both ARAL rows deep-link, so no row names the
    // picker at all and the role root takes it. Nothing links there in that case.
    expect(
      resolveActiveItemId("/teacher/aral", flattenNavGroups(getNavGroups("TEACHER", oneAral)))
    ).toBe("teacher-dashboard");
  });

  it("never steals the ARAL picker's header title", () => {
    // Same regression, different symptom: the header reads its title from the
    // active item's label, so the old href titled the ARAL picker page "End of
    // Terms Reports".
    for (const [, grades] of payloads) {
      const groups = getNavGroups("TEACHER", grades);
      expect(resolvePageTitle("/teacher/aral", groups)).not.toBe(
        "Term Grades"
      );
    }
    expect(resolvePageTitle("/teacher/aral", getNavGroups("TEACHER", []))).toBe(
      "Weekly Attendance"
    );
  });

  it("keeps Reports and the term report on separate routes, both directions", () => {
    // Neither string prefixes the other, but `resolveActiveHref` matches by
    // longest prefix and this is exactly the pair that rots — one rename to
    // /teacher/reports/terms and the two start swallowing each other. Asserted in
    // both directions so a one-sided fix cannot pass.
    const items = flattenNavGroups(getNavGroups("TEACHER", oneAral));
    expect(resolveActiveItemId("/teacher/reports", items)).toBe("teacher-reports");
    expect(resolveActiveItemId("/teacher/terms-reports", items)).toBe(
      "teacher-terms-reports"
    );
    expect(resolveActiveHref("/teacher/reports", items)).toBe("/teacher/reports");
    expect(resolveActiveHref("/teacher/terms-reports", items)).toBe(
      "/teacher/terms-reports"
    );
  });

  it("titles the resolver route after the term report", () => {
    const groups = getNavGroups("TEACHER", oneAral);
    expect(resolvePageTitle("/teacher/terms-reports", groups)).toBe(
      "Term Grades"
    );
    // And the neighbouring Reports route keeps its own label.
    expect(resolvePageTitle("/teacher/reports", groups)).toBe("Export");
  });
});

/**
 * v2: the row always points at `/teacher/terms-reports`, where the sheet itself
 * renders (All Advisories by default). The old grade-scoped URL redirects a
 * teacher there, so there is one URL for the rail to own, whatever the
 * teacher's advisory count.
 */
describe("getNavGroups — the term report's v2 URL", () => {
  const V2 = "/teacher/terms-reports";
  const one = [{ sectionId: "s1", gradeLevelId: "g1" }];
  const two = [...one, { sectionId: "s2", gradeLevelId: "g2" }];

  it("points the row at the v2 URL for one advisory, several, or none", () => {
    for (const advisoryPlacements of [one, two, [], undefined]) {
      const items = flattenNavGroups(getNavGroups("TEACHER", oneAral, { advisoryPlacements }));
      expect(items.find((i) => i.id === "teacher-terms-reports")?.href).toBe(V2);
    }
  });

  it("owns its URL, so the rail lights the row and not Dashboard", () => {
    const groups = getNavGroups("TEACHER", twoAral, { advisoryPlacements: two });
    const items = flattenNavGroups(groups);
    expect(resolveActiveItemId(V2, items)).toBe("teacher-terms-reports");
    expect(resolvePageTitle(V2, groups)).toBe("Term Grades");
  });

  it("does not take the ARAL picker or a grade page", () => {
    const items = flattenNavGroups(getNavGroups("TEACHER", oneAral, { advisoryPlacements: one }));
    expect(resolveActiveItemId("/teacher/aral/g1/attendance", items)).toBe(
      "teacher-aral-attendance"
    );
    expect(resolveActiveItemId("/teacher/reports", items)).toBe("teacher-reports");
  });

});

describe("getNavGroups — floating teacher", () => {
  const floating = () => getNavGroups("TEACHER", oneAral, { isFloating: true });
  it("closes Learners, Term Grades and MOSY Report with the Floating teacher pill", () => {
    const items = flattenNavGroups(floating());
    for (const id of ["teacher-learners", "teacher-terms-reports"]) {
      expect(items.find((i) => i.id === id)?.unavailable).toEqual({
        pill: "Floating teacher",
        reason: "for teachers who advise a section",
      });
    }
  });
  it("keeps the ARAL rows open", () => {
    const items = flattenNavGroups(floating());
    expect(items.filter((i) => i.id.startsWith("teacher-aral-") && i.id !== "teacher-aral-mosy" && i.id !== "teacher-aral-bosy").every((i) => !i.unavailable)).toBe(true);
  });
  it("drops the advisory rows outright when the teacher is also a volunteer", () => {
    const items = flattenNavGroups(getNavGroups("TEACHER", oneAral, { isFloating: true, isAralVolunteer: true }));
    expect(items.find((i) => i.id === "teacher-learners")).toBeUndefined();
  });
});

describe("getNavGroups — admin", () => {
  it("gives a Developer Admin the full sidebar: Overview, Management, School Setup, Monitoring, Developer Controls", () => {
    const groups = getNavGroups("SUPER_ADMIN", [], { isDeveloperAdmin: true });
    expect(groups.map((g) => g.label)).toEqual([
      "Overview",
      "Management",
      "School setup",
      "Monitoring",
      "Developer controls",
    ]);
    expect(groups[0].items.map((i) => i.label)).toEqual(["Dashboard"]);
    expect(groups[0].items[0].href).toBe("/admin");
    expect(groups[1].items.map((i) => i.label)).toEqual([
      "Learners",
      "Teachers",
      "School Heads",
      "Schools",
      "Transfers",
      "District Admins",
    ]);
    expect(groups[2].items.map((i) => i.label)).toEqual([
      "School Years",
      "End-of-Term Subjects",
      "Report Submissions",
    ]);
    expect(groups[3].items.map((i) => i.label)).toEqual(["Division Summary", "Support Inbox", "Deleted Records"]);
    // Developer Controls keeps its five original rows; assert those without
    // pinning the order of any row added in front of them.
    expect(groups[4].items.map((i) => i.label)).toEqual(
      expect.arrayContaining(["Audit Log", "Error Log", "Page Test Lab", "Database Console"])
    );
    expect(groups[4].items.map((i) => i.label)).not.toContain("Archived Records");
    expect(groups[4].items.find((i) => i.id === "admin-test-lab")).toMatchObject({ href: "/admin/test-lab" });
  });

  it("points every Management, Setup and Monitoring row at its nested path", () => {
    const items = flattenNavGroups(getNavGroups("SUPER_ADMIN"));
    const byId = Object.fromEntries(items.map((i) => [i.id, i.href]));
    expect(byId).toMatchObject({
      "admin-learners": "/admin/management/learners",
      "admin-teachers": "/admin/management/teachers",
      "admin-school-heads": "/admin/management/school-heads",
      "admin-schools": "/admin/management/schools",
      "admin-district-admins": "/admin/management/district-admins",
      "admin-school-years": "/admin/school-setup/school-years",
      "admin-term-subjects": "/admin/school-setup/term-subjects",
      "admin-submissions": "/admin/school-setup/report-submissions",
      "admin-transfers": "/admin/management/transfers",
      "admin-summary": "/admin/monitoring/division-summary",
      "admin-support": "/admin/monitoring/support",
      "admin-deleted-records": "/admin/monitoring/deleted-records",
    });
    expect(items.find((i) => i.id === "admin-teachers")).toMatchObject({ heavy: true });
    expect(items.find((i) => i.id === "admin-school-heads")).toMatchObject({ heavy: true });
  });

  it("gives a Division Admin the same menu without Developer Controls", () => {
    const division = getNavGroups("SUPER_ADMIN");
    const developer = getNavGroups("SUPER_ADMIN", [], { isDeveloperAdmin: true });
    expect(division).toEqual(developer.slice(0, 4));
    expect(division.map((g) => g.label)).not.toContain("Developer controls");
    const hrefs = flattenNavGroups(division).map((i) => i.href);
    for (const hidden of ["/admin/audit", "/admin/errors", "/admin/test-lab", "/admin/archive", "/admin/database"]) {
      expect(hrefs).not.toContain(hidden);
    }
  });

  it("adds Developer Controls only when isDeveloperAdmin is true", () => {
    expect(getNavGroups("SUPER_ADMIN", [], {}).map((g) => g.label)).not.toContain("Developer controls");
    expect(getNavGroups("SUPER_ADMIN", [], { isDeveloperAdmin: false }).map((g) => g.label)).not.toContain(
      "Developer controls"
    );
    expect(getNavGroups("SUPER_ADMIN", [], { isDeveloperAdmin: true }).map((g) => g.label)).toContain(
      "Developer controls"
    );
  });

  describe("active row for nested admin routes", () => {
    const items = flattenNavGroups(getNavGroups("SUPER_ADMIN", [], { isDeveloperAdmin: true }));

    it.each([
      ["/admin", "admin-dashboard"],
      ["/admin/management/schools", "admin-schools"],
      ["/admin/management/schools/new", "admin-schools"],
      ["/admin/management/schools/0b7f2c1e-1111-4222-8333-444455556666", "admin-schools"],
      ["/admin/management/learners", "admin-learners"],
      ["/admin/management/teachers", "admin-teachers"],
      ["/admin/management/school-heads", "admin-school-heads"],
      ["/admin/management/district-admins", "admin-district-admins"],
      ["/admin/school-setup/school-years", "admin-school-years"],
      ["/admin/school-setup/term-subjects", "admin-term-subjects"],
      ["/admin/school-setup/report-submissions", "admin-submissions"],
      ["/admin/management/transfers", "admin-transfers"],
      ["/admin/monitoring/division-summary", "admin-summary"],
      ["/admin/monitoring/division-summary/learners", "admin-summary"],
      ["/admin/monitoring/support", "admin-support"],
      ["/admin/audit", "admin-audit"],
    ])("%s lights %s", (path, id) => {
      expect(resolveActiveItemId(path, items)).toBe(id);
    });

    it("no longer claims the pre-restructure paths (they redirect before rendering)", () => {
      for (const legacy of ["/admin/schools", "/admin/accounts", "/admin/transfers", "/admin/summary/learners"]) {
        expect(resolveActiveItemId(legacy, items)).toBe("admin-dashboard");
      }
    });
  });
});

describe("getNavGroups — school head", () => {
  it("splits nav into Overview, Management and Communication & Records", () => {
    const groups = getNavGroups("SCHOOL_HEAD");
    expect(groups.map((g) => g.label)).toEqual([
      "Overview",
      "Management",
      "Communication & records",
    ]);
    // Dashboard sits above the labelled groups on its own so it reads as the
    // landing page, not as the first of the things you manage.
    expect(groups[0].items.map((i) => i.label)).toEqual(["Dashboard"]);
    expect(groups[0].items[0].href).toBe("/school-head");
    expect(groups[1].items.map((i) => i.label)).toEqual([
      "Learners",
      "Teachers",
      "Transfer",
      "Compliance",
      "School",
      "ARAL program",
    ]);
    expect(groups[1].items.map((i) => i.href)).toEqual([
      "/school-head/learners",
      "/school-head/teachers",
      "/school-head/transfer",
      "/school-head/monitoring",
      "/school-head/school",
      "/school-head/aral",
    ]);
    // Compliance is one row over three tabs (owner 2026-12-01); every tab lights it.
    const flat = flattenNavGroups(groups);
    for (const tab of ["non-compliance", "aral", "discrepancies"]) {
      expect(resolveActiveItemId(`/school-head/monitoring/${tab}`, flat)).toBe("school-head-compliance");
    }
    // School is one row over four tabs (owner 2026-12-01): two share its
    // prefix, the other two keep their old URLs and are claimed by `alsoOwns`.
    for (const path of [
      "/school-head/school",
      "/school-head/school/years",
      "/school-head/term-subjects",
      "/school-head/terms-reports/kinder",
    ]) {
      expect(resolveActiveItemId(path, flat)).toBe("school-head-school");
    }
    expect(resolveActiveItemId("/school-head/terms-reports", flat)).not.toBe("school-head-school");
    expect(groups[2].items.map((i) => i.label)).toEqual([
      "Announcements",
      "Reports",
      "Audit Log",
    ]);
  });

  it("keeps the Teachers pending badge in Management and lights the new rows by prefix", () => {
    const groups = getNavGroups("SCHOOL_HEAD", [], { pendingTeacherCount: 3 });
    expect(groups[1].items.find((i) => i.id === "school-head-teachers")?.badge).toBe(3);
    expect(getNavGroups("SCHOOL_HEAD")[1].items.find((i) => i.id === "school-head-teachers")?.badge).toBeUndefined();
    const items = flattenNavGroups(groups);
    expect(resolveActiveItemId("/school-head/learners", items)).toBe("school-head-learners");
    // ARAL Tutors became a Teachers tab (2026-12-01); its route lights Teachers.
    expect(resolveActiveItemId("/school-head/teachers/aral", items)).toBe("school-head-teachers");
    expect(resolveActiveItemId("/school-head/teachers/volunteers", items)).toBe("school-head-teachers");
    expect(resolveActiveItemId("/school-head/aral", items)).toBe("school-head-aral");
    // Cross-school transfers have their own Management row (2026-11-23).
    expect(resolveActiveItemId("/school-head/transfer", items)).toBe("school-head-transfer");
  });

  it("shows the Audit Log to a real School Head and a Developer, not a Division Admin", () => {
    const has = (opts?: { isDeveloperAdmin?: boolean }) =>
      flattenNavGroups(getNavGroups("SCHOOL_HEAD", [], opts)).some((i) => i.id === "school-head-audit");
    expect(has()).toBe(true);
    expect(has({ isDeveloperAdmin: true })).toBe(true);
    expect(has({ isDeveloperAdmin: false })).toBe(false);
  });

  it("points Teachers at the workspace root so every tab keeps it highlighted", () => {
    const items = flattenNavGroups(getNavGroups("SCHOOL_HEAD"));
    expect(items.find((i) => i.id === "school-head-teachers")?.href).toBe(
      "/school-head/teachers"
    );
    // Longest-prefix matching is what lets one sidebar entry serve all four tab
    // routes. A tab-specific href here would leave three of the four tabs
    // highlighting nothing but Dashboard.
    for (const tab of ["pending", "inactive", "declined"]) {
      expect(resolveActiveHref(`/school-head/teachers/${tab}`, items)).toBe(
        "/school-head/teachers"
      );
    }
  });
});

describe("getNavGroups — district admin", () => {
  it("opens with Overview → Dashboard, then Management, Monitoring, Operations; no Settings", () => {
    const groups = getNavGroups("DISTRICT_ADMIN");
    expect(groups.map((g) => g.label)).toEqual(["Overview", "Management", "Monitoring", "Operations"]);
    expect(groups[0].items.map((i) => [i.label, i.href])).toEqual([["Dashboard", "/district"]]);
    expect(flattenNavGroups(groups).some((i) => i.href.startsWith("/district/settings"))).toBe(false);
  });

  it("orders Operations as Announcements, Revision access", () => {
    const groups = getNavGroups("DISTRICT_ADMIN");
    const operations = groups.find((g) => g.label === "Operations");
    expect(operations?.items.map((i) => i.label)).toEqual(["Announcements", "Revision access"]);
  });

  it("lists Deleted Records under Monitoring for both Super Admin tiers; the district admin has no deleted or IP row", () => {
    for (const options of [{}, { isDeveloperAdmin: true }]) {
      const monitoring = getNavGroups("SUPER_ADMIN", [], options).find((g) => g.label === "Monitoring");
      const row = monitoring?.items.find((i) => i.id === "admin-deleted-records");
      expect(row).toMatchObject({ label: "Deleted Records", href: "/admin/monitoring/deleted-records", heavy: true });
    }
    const items = flattenNavGroups(getNavGroups("DISTRICT_ADMIN"));
    expect(items.some((i) => i.href === "/district/deleted-learners" || i.href === "/district/ip-learners")).toBe(false);
  });

  it("highlights Learners on the old IP and deleted pages, now Learners tabs", () => {
    const items = flattenNavGroups(getNavGroups("DISTRICT_ADMIN"));
    expect(resolveActiveHref("/district/ip-learners", items)).toBe("/district/learners");
    expect(resolveActiveHref("/district/deleted-learners", items)).toBe("/district/learners");
  });

  it("labels the unlocks row 'Revision access', matching the page's H1", () => {
    const items = flattenNavGroups(getNavGroups("DISTRICT_ADMIN"));
    const unlocks = items.find((i) => i.id === "district-unlocks");
    expect(unlocks?.label).toBe("Revision access");
    expect(unlocks?.href).toBe("/district/unlocks");
  });

  it("lists Management in the division's order: Learners, Teachers, School Heads, Schools, Transfers", () => {
    const management = getNavGroups("DISTRICT_ADMIN").find((g) => g.label === "Management");
    expect(management?.items.map((i) => [i.label, i.href])).toEqual([
      ["Learners", "/district/learners"],
      ["Teachers", "/district/teachers"],
      ["School Heads", "/district/school-heads"],
      ["Schools", "/district/schools"],
      ["Transfers", "/district/transfers"],
    ]);
  });

  it("lists Monitoring as District Summary, Support Inbox", () => {
    const monitoring = getNavGroups("DISTRICT_ADMIN").find((g) => g.label === "Monitoring");
    expect(monitoring?.items.map((i) => i.label)).toEqual(["District Summary", "Support Inbox"]);
  });

  it("has one District Summary row under Monitoring, not a row per facet", () => {
    const groups = getNavGroups("DISTRICT_ADMIN");
    const summaryRows = flattenNavGroups(groups).filter((i) => i.href.startsWith("/district/summary"));
    expect(summaryRows).toEqual([expect.objectContaining({ id: "district-summary", label: "District Summary", href: "/district/summary" })]);
    expect(groups.find((g) => g.items.some((i) => i.id === "district-summary"))?.label).toBe("Monitoring");
  });

  it("highlights District Summary on every facet page", () => {
    const items = flattenNavGroups(getNavGroups("DISTRICT_ADMIN"));
    expect(resolveActiveHref("/district/summary/compliance", items)).toBe("/district/summary");
  });
});

describe("resolveActiveHref", () => {
  const items = flattenNavGroups(getNavGroups("TEACHER", oneAral));

  it("prefers the longest matching prefix over the role home", () => {
    expect(resolveActiveHref("/teacher/learners/abc", items)).toBe("/teacher/learners");
  });

  it("matches the role home only exactly", () => {
    expect(resolveActiveHref("/teacher", items)).toBe("/teacher");
  });

  it("returns undefined for an unmatched path", () => {
    expect(resolveActiveHref("/account/set-password", items)).toBeUndefined();
  });

  it("restores plain longest-prefix matching for role roots (SUPER_ADMIN/SCHOOL_HEAD parity)", () => {
    const adminItems = flattenNavGroups(getNavGroups("SUPER_ADMIN"));
    expect(resolveActiveHref("/admin/settings", adminItems)).toBe("/admin");
  });

  it("still prefix-matches the teacher role root for non-nav nested routes", () => {
    expect(resolveActiveHref("/teacher/settings/change-password", items)).toBe("/teacher");
  });
});

describe("resolveActiveItemId", () => {
  it("gives /teacher/reports to the item that serves it", () => {
    // "Term Grades" used to be parked on /teacher/reports with
    // `soon: true`, and it comes FIRST in the flattened list — so the soon filter
    // was the only thing stopping it taking the highlight from the Reports page.
    // It owns its own route now, and Reports must keep hold of this one either
    // way: this is the assertion that catches the parked href coming back.
    const items = flattenNavGroups(getNavGroups("TEACHER", oneAral));
    expect(resolveActiveItemId("/teacher/reports", items)).toBe("teacher-reports");
  });

  it("resolves the first of two colliding live hrefs deterministically", () => {
    const icon = () => null;
    const items = [
      { id: "first", label: "First", href: "/x", icon },
      { id: "second", label: "Second", href: "/x", icon },
    ];
    expect(resolveActiveItemId("/x", items)).toBe("first");
  });

  it("produces unique ids within each role's flattened nav list", () => {
    for (const [role, grades] of [
      ["TEACHER", oneAral],
      ["SUPER_ADMIN", undefined],
      ["SCHOOL_HEAD", undefined],
    ] as const) {
      const items = flattenNavGroups(getNavGroups(role, grades));
      const ids = items.map((i) => i.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});

describe("resolvePageTitle", () => {
  const groups = getNavGroups("TEACHER", oneAral);

  it("uses the active nav item label", () => {
    expect(resolvePageTitle("/teacher", groups)).toBe("Dashboard");
    expect(resolvePageTitle("/teacher/learners/abc", groups)).toBe("Learners");
  });

  it("titles a route after the item that serves it, not the row above it", () => {
    // Two distinct labels on two adjacent routes; the term report sat on this one
    // while it was parked, so a title of "Term Grades" here is the shape
    // of that regression returning.
    expect(resolvePageTitle("/teacher/reports", groups)).toBe("Export");
    expect(resolvePageTitle("/teacher/terms-reports", groups)).toBe(
      "Term Grades"
    );
  });

  it("falls back to a humanised last segment when nothing matches", () => {
    expect(resolvePageTitle("/teacher/settings/change-password", groups)).toBe(
      "Change password"
    );
  });

  it("falls back to LITRACK at the root", () => {
    expect(resolvePageTitle("/", groups)).toBe("LITRACK");
  });
});

describe("getNavGroups — learner-scoped ARAL pages", () => {
  const items = flattenNavGroups(getNavGroups("TEACHER", oneAral));

  // These three pages live under /teacher/aral/<gradeId>/learners/<id>/, which no
  // ARAL row is a prefix of. Before `alsoOwns`, the only row matching them was the
  // role root /teacher, so opening a learner's ARAL profile lit up Dashboard.
  it("keeps the highlight on ARAL Profiling while a profile is being filled in", () => {
    expect(resolveActiveItemId("/teacher/aral/g1/learners/l1/update", items)).toBe(
      "teacher-aral-profiling"
    );
  });

  it("keeps the highlight on the learner's weekly attendance and reading level rows", () => {
    expect(resolveActiveItemId("/teacher/aral/g1/learners/l1/attendance", items)).toBe(
      "teacher-aral-attendance"
    );
    expect(resolveActiveItemId("/teacher/aral/g1/learners/l1/reading-level", items)).toBe(
      "teacher-aral-reading-level"
    );
  });

  it("does not hand these routes to Dashboard", () => {
    for (const path of [
      "/teacher/aral/g1/learners/l1/update",
      "/teacher/aral/g1/learners/l1/attendance",
      "/teacher/aral/g1/learners/l1/reading-level",
    ]) {
      expect(resolveActiveItemId(path, items)).not.toBe("teacher-dashboard");
    }
  });

  it("leaves the grade-scoped ARAL pages and the picker alone", () => {
    expect(resolveActiveItemId("/teacher/aral/g1/attendance", items)).toBe(
      "teacher-aral-attendance"
    );
    expect(resolveActiveItemId("/teacher/aral/profiling", items)).toBe("teacher-aral-profiling");
  });
});
