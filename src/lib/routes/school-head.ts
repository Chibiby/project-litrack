/**
 * Single source of truth for School Head route paths.
 *
 * These strings appear in ~60 places: the sidebar nav config, in-page links,
 * dashboard aggregate CTAs, the post-login prefetch warmer, each page's own
 * `resolveSchoolContext` / pagination `basePath` argument, and 14
 * `revalidatePath` calls spread across seven server-action modules.
 *
 * A `revalidatePath` string that drifts from its route fails *silently* — no
 * exception, no failing test, just a page serving stale data. Centralising the
 * paths makes a route move a one-file edit that `tsc` propagates.
 *
 * Plain string constants with no imports, so this is safe to pull into Edge
 * middleware, server actions, and client components alike.
 */
export const SCHOOL_HEAD_ROUTES = {
  dashboard: "/school-head",

  /** Outside the `(app)` group: the first-run wizard has no sidebar. */
  profiling: "/school-head/profiling",

  /**
   * School setup workspace. Grade levels, school years and school info are one
   * job — configure the school — so they are tabs under one route rather than
   * three sidebar entries.
   */
  school: "/school-head/school",
  /**
   * Deliberately the same path as `school`: the workspace root *serves* the
   * grade-levels panel rather than redirecting to a child segment. A redirecting
   * root would cost a second round trip on the most-clicked sidebar item, and
   * pointing the sidebar at a child instead would lose the highlight on the
   * other two tabs (`resolveActiveHref` matches by prefix).
   *
   * The separate key keeps call sites honest about *what* they are busting, and
   * means only one line changes if grade levels ever gets its own segment.
   */
  schoolGradeLevels: "/school-head/school",
  schoolYears: "/school-head/school/years",
  /** School details now live in Settings (owner 2026-12-01); the old Overview path redirects here. */
  settingsSchool: "/school-head/settings/school",

  /**
   * Teachers workspace. The path is unchanged and Active remains the default
   * view, so every existing link and `revalidatePath("/school-head/teachers")`
   * still resolves; the other states become child segments instead of tables
   * stacked below the fold.
   */
  teachers: "/school-head/teachers",
  /** Active teachers who tutor ARAL learners, plus every Non-DepEd ARAL volunteer (owner 2026-12-01). */
  teachersAral: "/school-head/teachers/aral",
  /** Active Non-DepEd ARAL volunteers only. */
  teachersVolunteers: "/school-head/teachers/volunteers",
  teachersPending: "/school-head/teachers/pending",
  teachersInactive: "/school-head/teachers/inactive",
  teachersDeclined: "/school-head/teachers/declined",
  teachersRemoved: "/school-head/teachers/removed",

  /** Read-only learner directory for the school (Management group). */
  learners: "/school-head/learners",
  /** Cross-school transfers of learners, teachers and ARAL volunteers (Management group). */
  transfer: "/school-head/transfer",
  /**
   * Old ARAL Tutors page. Folded into the Teachers tabs (owner 2026-12-01);
   * the path now redirects to `teachersAral` so bookmarks keep working.
   */
  aralTeachers: "/school-head/aral-teachers",

  /**
   * Compliance (Management group): the tabbed section over the three pages
   * below. Opens its first tab.
   */
  compliance: "/school-head/monitoring",
  /** Compliance tab: teachers behind on their tasks. */
  monitoringNonCompliance: "/school-head/monitoring/non-compliance",
  /** Compliance tab: ARAL tutors behind on attendance, reading level or profiling. */
  monitoringAral: "/school-head/monitoring/aral",
  /** Compliance tab: learner and section records that do not add up. */
  monitoringDiscrepancies: "/school-head/monitoring/discrepancies",

  aral: "/school-head/aral",
  announcements: "/school-head/announcements",
  /** End of Terms subject list per grade (sidebar item). */
  termSubjects: "/school-head/term-subjects",
  /** Which teacher handles each grade's subject, and that subject's reports (School tab). */
  subjectAssignment: "/school-head/subject-assignment",
  reports: "/school-head/reports",
  /** Read-only Kindergarten End-of-Term competency checklist, per learner. */
  kinderChecklist: "/school-head/terms-reports/kinder",
  audit: "/school-head/audit",
  ipLearners: "/school-head/ip-learners",

  /** Settings workspace root — what the sidebar and the prefetch warmer target. */
  settings: "/school-head/settings",
  settingsProfile: "/school-head/settings/profile",
  settingsSecurity: "/school-head/settings/security",
} as const;

export type SchoolHeadRoute =
  (typeof SCHOOL_HEAD_ROUTES)[keyof typeof SCHOOL_HEAD_ROUTES];

/**
 * Paths that existed before the workspace restructure. Each one still resolves
 * to a `redirect()` stub that forwards to its replacement, preserving any
 * `?schoolId=` so a Super Admin's bookmark keeps its school context. Deleting a
 * stub 404s bookmarks and stale emails, so they stay.
 */
export const SCHOOL_HEAD_LEGACY_ROUTES = {
  "/school-head/school-years": SCHOOL_HEAD_ROUTES.schoolYears,
  "/school-head/grade-levels": SCHOOL_HEAD_ROUTES.schoolGradeLevels,
  "/school-head/school-info": SCHOOL_HEAD_ROUTES.settingsSchool,
  /** The School group's Overview page, folded into Settings (owner 2026-12-01). */
  "/school-head/school/info": SCHOOL_HEAD_ROUTES.settingsSchool,
  /** Soft-deprecated well before this restructure: sections live under grade levels. */
  "/school-head/sections": SCHOOL_HEAD_ROUTES.schoolGradeLevels,
} as const;
