/**
 * The demonstration tenant, as the ARAL training video refers to it.
 *
 * These strings are deliberately literal — the training script and the recorded
 * screen must read the same, so the district is exactly "[demo district]", the
 * school is "[demo school 1]", square brackets included,
 * and the School ID is exactly "123456". Changing any of them desynchronises the
 * video from the app, so treat them as fixed copy rather than configuration.
 *
 * Pure constants only: no Prisma, no `server-only`, so the login form and the
 * admin settings client component can both import them.
 */

/** District name, verbatim. Shown in the login District dropdown. */
export const DEMO_DISTRICT_NAME = "[demo district]";

/**
 * School ID of the demo school. Doubles as its School Head's first-login
 * password — that is the system-wide rule for a freshly created school (see
 * `createSchool`), and the video teaches it, so the demo must not be a special
 * case.
 *
 * A real school may already own this ID; the demo school can still carry it
 * only because the unique index on `School.schoolIdCode` is partial
 * (`WHERE "isDemo" = false`).
 */
export const DEMO_SCHOOL_ID_CODE = "123456";

export type DemoSchoolSpec = {
  /** Stable identifier for this school within the demo set. Never shown. */
  key: string;
  /** School name, verbatim. Shown in the login School dropdown. */
  name: string;
  /**
   * What this school's School Head synthetic email is derived from, instead of
   * the School ID.
   *
   * Two reasons it cannot be the bare School ID. A real school may already own
   * 123456 — one does — and its School Head is then already
   * `sh@123456.<domain>`. `User.email` is unique and the auth system rejects
   * duplicates outright, so the demo school needs its own address:
   * `sh@demo-1-123456.<domain>`.
   *
   * Still a synthetic address, so these accounts stay correctly barred from
   * email password recovery. Invisible during the recording either way: the
   * login page asks for a district and a school, never an email.
   */
  emailCode: string;
};

/**
 * The demo schools, in `DEMO_DISTRICT_NAME`.
 *
 * Page Test Lab works inside school 1 (project owner, 2026-09-17,
 * docs/test-lab-spec.md). School 2 exists only as somewhere for school 1 to
 * transfer learners and teachers to, and for its own School Head to accept
 * them (owner 2026-12-01); it holds no fixtures. Keep school 1 first:
 * `findDemoSchools` sorts by name and Test Lab takes the first.
 */
export const DEMO_SCHOOLS: readonly [DemoSchoolSpec, ...DemoSchoolSpec[]] = [
  {
    key: "1",
    name: "[demo school 1]",
    emailCode: `demo-1-${DEMO_SCHOOL_ID_CODE}`,
  },
  {
    key: "2",
    name: "[demo school 2]",
    emailCode: `demo-2-${DEMO_SCHOOL_ID_CODE}`,
  },
];

export const DEMO_REGION = "[demo region]";
export const DEMO_DIVISION = "[demo division]";
export const DEMO_ADDRESS = "[demo address]";

/**
 * Legacy SystemSetting key for the old deployment-wide demo switch.
 *
 * Nothing reads it any more. Demo visibility is per browser now — a signed
 * cookie written by "Open demo session" (`@/lib/demo/session`) — because a
 * global row meant that switching the demo on for a recording put the training
 * district in front of every real teacher until somebody switched it back off.
 *
 * The constant stays so a deployment whose `demo.enabled` row is still "true"
 * has a name for the inert row, and so the test that pins the key keeps the
 * history honest. Do not add a reader.
 */
export const DEMO_ENABLED_KEY = "demo.enabled";
