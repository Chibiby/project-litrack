import {
  TEACHER_TASK_KINDS,
  type TeacherTaskKind,
  type TeacherTaskRow,
} from "@/lib/teacher-tasks/types";
import type { AttentionItem } from "@/lib/dashboard/school-head-overview";

/**
 * The teacher dashboard's "Needs your attention" list, from the same task
 * facts the School Head's Teacher Tasks monitor reads (owner 2026-12-03), so
 * the teacher and their School Head see the same thing. Open tasks first,
 * finished ones after with a check mark; tasks that do not apply are left out.
 */

const LABEL: Record<TeacherTaskKind, string> = {
  MOSY: "Submit the MOSY report",
  READING_LEVEL: "Record reading levels",
  ATTENDANCE: "Take weekly attendance",
  ARAL_PROFILING: "Finish ARAL profiles",
  END_OF_TERM: "Term grades",
  LLC: "Finish LLC Reports",
};

export type TeacherTaskHrefs = Record<TeacherTaskKind, string>;

export function buildTeacherAttention(
  row: TeacherTaskRow,
  hrefs: TeacherTaskHrefs,
): AttentionItem[] {
  const open: AttentionItem[] = [];
  const done: AttentionItem[] = [];
  for (const kind of TEACHER_TASK_KINDS) {
    const task = row.tasks[kind];
    if (task.state === "NOT_APPLICABLE") continue;
    const item: AttentionItem = {
      id: kind,
      label: LABEL[kind],
      detail: task.detail,
      href: hrefs[kind],
      badge:
        task.state === "DONE"
          ? null
          : task.missing !== undefined
            ? `${task.missing.toLocaleString("en-US")} left`
            : "Not done",
      tone: task.state === "DONE" ? "muted" : "amber",
    };
    if (task.state === "DONE") done.push({ ...item, done: true });
    else open.push(item);
  }
  return [...open, ...done];
}

/** Tasks done and tasks that apply, for the Progress chart's last row. */
export function teacherTaskTally(row: TeacherTaskRow): { done: number; total: number } {
  let done = 0;
  let total = 0;
  for (const kind of TEACHER_TASK_KINDS) {
    const state = row.tasks[kind].state;
    if (state === "NOT_APPLICABLE") continue;
    total += 1;
    if (state === "DONE") done += 1;
  }
  return { done, total };
}
