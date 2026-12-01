import type { DiscrepancyKind, DiscrepancySummary } from "@/lib/monitoring/discrepancy-kinds";
import type {
  TeacherTaskKind,
  TeacherTaskRow,
  TeacherTaskSummary,
} from "@/lib/teacher-tasks/types";

/**
 * The tasks a teacher owes as an ARAL tutor (tutor of ARAL learners). MOSY and
 * end-of-term sheets belong to the advisory class, so they are not here.
 */
export const ARAL_TASK_KINDS = ["ATTENDANCE", "READING_LEVEL", "ARAL_PROFILING"] as const satisfies readonly TeacherTaskKind[];

/** True when at least one ARAL task applies to the teacher — they tutor ARAL learners. */
export function isAralTeacherRow(row: TeacherTaskRow): boolean {
  return ARAL_TASK_KINDS.some((k) => row.tasks[k].state !== "NOT_APPLICABLE");
}

/** True when the teacher is behind on an ARAL task. */
export function hasPendingAralTask(row: TeacherTaskRow): boolean {
  return ARAL_TASK_KINDS.some((k) => row.tasks[k].state === "PENDING");
}

/**
 * The ARAL tutors only, each row narrowed to its ARAL tasks: `pendingKinds`
 * keeps ARAL kinds only, so filters and counts on the ARAL page read the same
 * way they do on Non-compliance.
 */
export function aralTeacherSummary(summary: TeacherTaskSummary): TeacherTaskSummary {
  const aralKinds: readonly TeacherTaskKind[] = ARAL_TASK_KINDS;
  const rows = summary.rows
    .filter(isAralTeacherRow)
    .map((row) => ({ ...row, pendingKinds: row.pendingKinds.filter((k) => aralKinds.includes(k)) }));
  const pendingByKind = { ...summary.pendingByKind };
  for (const k of Object.keys(pendingByKind) as TeacherTaskKind[]) {
    pendingByKind[k] = aralKinds.includes(k)
      ? rows.filter((r) => r.pendingKinds.includes(k)).length
      : 0;
  }
  return {
    ...summary,
    rows,
    teachersWithPending: rows.filter((r) => r.pendingKinds.length > 0).length,
    pendingByKind,
  };
}

export type MonitoringCounts = {
  teachers: number;
  teachersWithPending: number;
  aralTeachers: number;
  aralTeachersWithPending: number;
  pendingByKind: Record<TeacherTaskKind, number>;
  discrepancyTotal: number;
  discrepancyByKind: Record<DiscrepancyKind, number>;
};

/** The numbers the dashboard panel and the "Needs your attention" pop-up show. Pure. */
export function buildMonitoringCounts(
  tasks: TeacherTaskSummary,
  discrepancies: DiscrepancySummary
): MonitoringCounts {
  const aral = tasks.rows.filter(isAralTeacherRow);
  return {
    teachers: tasks.rows.length,
    teachersWithPending: tasks.teachersWithPending,
    aralTeachers: aral.length,
    aralTeachersWithPending: aral.filter(hasPendingAralTask).length,
    pendingByKind: tasks.pendingByKind,
    discrepancyTotal: discrepancies.total,
    discrepancyByKind: Object.fromEntries(
      discrepancies.groups.map((g) => [g.kind, g.count])
    ) as Record<DiscrepancyKind, number>,
  };
}

export type ComplianceStats = {
  /** Every task that applies to a teacher (not N/A), across all teachers. */
  allTasks: number;
  completed: number;
  pending: number;
  /** ARAL tutors behind on an ARAL task — the ARAL Monitoring tab's count. */
  aralTeachersBehind: number;
  /** Records that do not add up — the Discrepancies tab's count. */
  discrepancies: number;
  /** Teachers not done with each of these three tasks. */
  pendingByTask: { attendance: number; readingLevel: number; mosy: number };
};

/** The two stat groups above the Compliance tabs (owner 2026-12-01). Pure. */
export function buildComplianceStats(
  tasks: TeacherTaskSummary,
  discrepancies: DiscrepancySummary
): ComplianceStats {
  let completed = 0;
  let pending = 0;
  for (const row of tasks.rows) {
    for (const status of Object.values(row.tasks)) {
      if (status.state === "DONE") completed += 1;
      else if (status.state === "PENDING") pending += 1;
    }
  }
  return {
    allTasks: completed + pending,
    completed,
    pending,
    aralTeachersBehind: tasks.rows.filter(isAralTeacherRow).filter(hasPendingAralTask).length,
    discrepancies: discrepancies.total,
    pendingByTask: {
      attendance: tasks.pendingByKind.ATTENDANCE,
      readingLevel: tasks.pendingByKind.READING_LEVEL,
      mosy: tasks.pendingByKind.MOSY,
    },
  };
}
