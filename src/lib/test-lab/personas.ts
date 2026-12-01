import { DEMO_SCHOOLS } from "@/lib/demo/constants";
import {
  adminSyntheticEmail,
  schoolHeadSyntheticEmail,
  teacherSyntheticEmail,
} from "@/lib/auth/synthetic-email";

/**
 * Page Test Lab personas (docs/test-lab-spec.md).
 *
 * Every persona but `district` is an account inside the one demo school, found
 * by a fixed synthetic email. `district` is the demo district admin: no school,
 * assigned to `DEMO_DISTRICT_NAME` only, so its scope is the demo schools. The email alone is never trusted as proof of "demo": the
 * lookup in `startTestLabSession` also requires `school.isDemo`, and
 * `assertTestableSchool` re-checks the school — so a real account that somehow
 * held one of these addresses still could not be started from Test Lab.
 *
 * Pure: no Prisma, no `server-only`, so the Test Lab page and its tests can
 * import it.
 */

/**
 * `teacher` is the multi-advisory teacher (two sections). The other teacher
 * personas cover the remaining kinds: one advisory section, floating (none),
 * and the Non-DepEd ARAL Volunteer. `teacher-unprofiled` and
 * `volunteer-unprofiled` are approved but have not finished profiling, so the
 * forced first-run wizard (and, for the volunteer, its locked designation) can
 * be seen as a new account sees it. `district` is the demo district admin.
 */
export const TEST_LAB_PERSONAS = [
  "head",
  "head-2",
  "teacher",
  "teacher-single",
  "teacher-floating",
  "teacher-volunteer",
  "pending-teacher",
  "teacher-unprofiled",
  "volunteer-unprofiled",
  "district",
  "grade-k",
  "grade-1",
  "grade-3",
  "grade-4",
  "grade-5",
  "grade-6",
  "grade-7",
  "grade-8",
  "grade-9",
  "grade-10",
] as const;
export type TestLabPersona = (typeof TEST_LAB_PERSONAS)[number];

/**
 * One adviser per grade, Kinder to Grade 10 (owner 2026-12-01), each with one
 * section of five demo learners. Grade 2's adviser is the existing
 * single-advisory teacher (Grade 2-A keeps its eight learners). Kinder-A and
 * Grade 1-A stay with the multi-advisory teacher, so the Kinder and Grade 1
 * advisers get their own section, "C" (an earlier Test Lab session gave Anna Kinder-B, so "B" is not free).
 */
export type GradeTeacher = {
  grade: "KINDER" | "G1" | "G2" | "G3" | "G4" | "G5" | "G6" | "G7" | "G8" | "G9" | "G10";
  /** Button label, e.g. "Kinder", "Grade 3". */
  label: string;
  persona: TestLabPersona;
  sectionName: "A" | "C";
};

export const GRADE_TEACHERS: readonly GradeTeacher[] = [
  { grade: "KINDER", label: "Kinder", persona: "grade-k", sectionName: "C" },
  { grade: "G1", label: "Grade 1", persona: "grade-1", sectionName: "C" },
  { grade: "G2", label: "Grade 2", persona: "teacher-single", sectionName: "A" },
  { grade: "G3", label: "Grade 3", persona: "grade-3", sectionName: "A" },
  { grade: "G4", label: "Grade 4", persona: "grade-4", sectionName: "A" },
  { grade: "G5", label: "Grade 5", persona: "grade-5", sectionName: "A" },
  { grade: "G6", label: "Grade 6", persona: "grade-6", sectionName: "A" },
  { grade: "G7", label: "Grade 7", persona: "grade-7", sectionName: "A" },
  { grade: "G8", label: "Grade 8", persona: "grade-8", sectionName: "A" },
  { grade: "G9", label: "Grade 9", persona: "grade-9", sectionName: "A" },
  { grade: "G10", label: "Grade 10", persona: "grade-10", sectionName: "A" },
];

/**
 * The forced first-sign-in password page. It sits outside every role tree, and
 * an impersonated session is never redirected to it (`requireUser` leaves the
 * flag for the real person), so Test Lab opens it by this one exact path. The
 * form there is a dry run under Test Lab.
 */
export const TEST_LAB_SET_PASSWORD_PATH = "/account/set-password";

/** The demo school Test Lab works in. */
export const TEST_LAB_SCHOOL = DEMO_SCHOOLS[0];

/**
 * The second demo school: only a transfer destination, with its own School
 * Head (`head-2`) to accept what school 1 sends (owner 2026-12-01).
 */
export const TEST_LAB_TRANSFER_SCHOOL = DEMO_SCHOOLS[1] ?? DEMO_SCHOOLS[0];

/**
 * The fixed synthetic email for each persona.
 *
 * The head is the demo school's existing School Head. The teacher addresses use
 * the ordinary teacher convention (`<username>@school.local`); the `testlab.`
 * prefix can never collide with a real teacher, whose usernames are always
 * `teacher.<lastname>.<4hex>`.
 */
export function testLabPersonaEmail(persona: TestLabPersona): string {
  const code = TEST_LAB_SCHOOL.emailCode;
  switch (persona) {
    case "head":
      return schoolHeadSyntheticEmail(code);
    case "head-2":
      return schoolHeadSyntheticEmail(TEST_LAB_TRANSFER_SCHOOL.emailCode);
    case "teacher":
      return teacherSyntheticEmail(`testlab.teacher.${code}`);
    case "teacher-single":
      return teacherSyntheticEmail(`testlab.single.${code}`);
    case "teacher-floating":
      return teacherSyntheticEmail(`testlab.floating.${code}`);
    case "teacher-volunteer":
      return teacherSyntheticEmail(`testlab.volunteer.${code}`);
    case "pending-teacher":
      return teacherSyntheticEmail(`testlab.pending.${code}`);
    case "teacher-unprofiled":
      return teacherSyntheticEmail(`testlab.newteacher.${code}`);
    case "volunteer-unprofiled":
      return teacherSyntheticEmail(`testlab.newvolunteer.${code}`);
    case "district":
      return adminSyntheticEmail(`testlab.district.${code}`);
    case "grade-k":
    case "grade-1":
    case "grade-3":
    case "grade-4":
    case "grade-5":
    case "grade-6":
    case "grade-7":
    case "grade-8":
    case "grade-9":
    case "grade-10":
      // e.g. testlab.grade-k.<code>, testlab.grade-10.<code>
      return teacherSyntheticEmail(`testlab.${persona}.${code}`);
  }
}

export function testLabPersonaRole(
  persona: TestLabPersona
): "SCHOOL_HEAD" | "TEACHER" | "DISTRICT_ADMIN" {
  if (persona === "head" || persona === "head-2") return "SCHOOL_HEAD";
  if (persona === "district") return "DISTRICT_ADMIN";
  return "TEACHER";
}

export function testLabRoleHome(persona: TestLabPersona): "/school-head" | "/teacher" | "/district" {
  if (persona === "head" || persona === "head-2") return "/school-head";
  if (persona === "district") return "/district";
  return "/teacher";
}

/**
 * Whether `next` is a safe in-app destination for this persona.
 *
 * Deliberately a prefix rule for now; the spec's final rule is "exactly a
 * checklist href for the persona's role", and this is the one function to
 * tighten when the checklist lands. Refuses: anything outside the persona's
 * role tree (including look-alikes such as `/teachers`), protocol-relative
 * `//`, backslashes (browsers read `\` as `/`), a scheme, and whitespace or
 * control characters.
 */
export function isAllowedTestLabNext(persona: TestLabPersona, next: string): boolean {
  if (next === TEST_LAB_SET_PASSWORD_PATH && persona !== "district") return true;
  const home = testLabRoleHome(persona);
  if (next !== home && !next.startsWith(`${home}/`) && !next.startsWith(`${home}?`)) {
    return false;
  }
  if (next.includes("//") || next.includes("\\")) return false;
  if (/%(2f|5c|00)/i.test(next)) return false;
  if (/^[a-z][a-z0-9+.-]*:/i.test(next)) return false;
  // eslint-disable-next-line no-control-regex
  if (/[\s\u0000-\u001f\u007f]/.test(next)) return false;

  // The checks above compare the raw string, but a browser resolves the path
  // before it navigates: `/teacher/../admin` starts with `/teacher/` yet lands
  // on `/admin`. So re-run the role-tree check on the resolved path, and refuse
  // anything whose resolution moved it — dot segments and encoded slashes
  // (`%2f`, `%5c`) both show up here as a mismatch.
  let resolvedPath: string;
  try {
    resolvedPath = new URL(next, "https://litrack.invalid").pathname;
  } catch {
    return false;
  }
  if (resolvedPath !== home && !resolvedPath.startsWith(`${home}/`)) return false;
  if (resolvedPath !== next.split("?")[0]) return false;
  return true;
}

/** `next` when allowed, else the persona's role home. */
export function resolveTestLabNext(persona: TestLabPersona, next: string | undefined): string {
  return next !== undefined && isAllowedTestLabNext(persona, next) ? next : testLabRoleHome(persona);
}
