import { describe, expect, it } from "vitest";
import {
  teacherTrendChips,
  type TeacherTrendCounts,
} from "@/lib/dashboard/teacher-trend-shape";
import { buildTeacherAttention, teacherTaskTally } from "@/lib/dashboard/teacher-attention";
import {
  TEACHER_TASK_KINDS,
  type TaskStatus,
  type TeacherTaskKind,
  type TeacherTaskRow,
} from "@/lib/teacher-tasks/types";

const base: TeacherTrendCounts = {
  learners: 40,
  aralLearners: 12,
  pendingProfiles: 6,
  readingDue: 5,
  attendanceMarked: 8,
  readingRecorded: 7,
  profilesDone: 6,
  tasksDone: 2,
};

describe("teacherTrendChips", () => {
  it("shows no chip without a baseline", () => {
    expect(teacherTrendChips(base, null)).toEqual({});
  });

  it("words roster totals as a percentage and to-do counts as counts", () => {
    const chips = teacherTrendChips({ ...base, learners: 43, readingRecorded: 10 }, base);
    expect(chips.learners).toEqual({ direction: "up", amount: "7.5%", tone: "good" });
    expect(chips.readingRecorded).toEqual({ direction: "up", amount: "3", tone: "good" });
  });

  it("counts less work left as good", () => {
    const chips = teacherTrendChips({ ...base, pendingProfiles: 4, readingDue: 7 }, base);
    expect(chips.pendingProfiles).toEqual({ direction: "down", amount: "2", tone: "good" });
    expect(chips.readingDue).toEqual({ direction: "up", amount: "2", tone: "bad" });
  });
});

function row(states: Partial<Record<TeacherTaskKind, Partial<TaskStatus>>>): TeacherTaskRow {
  const kinds: TeacherTaskKind[] = [...TEACHER_TASK_KINDS];
  const tasks = Object.fromEntries(
    kinds.map((kind) => [
      kind,
      { kind, state: "DONE", detail: `${kind} detail`, ...states[kind] } as TaskStatus,
    ]),
  ) as Record<TeacherTaskKind, TaskStatus>;
  return {
    teacherId: "t1",
    name: "Cruz, Ana",
    advisorySections: [],
    tasks,
    pendingKinds: kinds.filter((k) => tasks[k].state === "PENDING"),
    remindedToday: false,
  };
}

const hrefs = {
  MOSY: "/mosy",
  READING_LEVEL: "/reading",
  ATTENDANCE: "/attendance",
  ARAL_PROFILING: "/profiling",
  END_OF_TERM: "/terms",
  LLC: "/llc",
};

describe("buildTeacherAttention", () => {
  it("lists open tasks first, done ones after, and leaves out tasks that do not apply", () => {
    const items = buildTeacherAttention(
      row({
        READING_LEVEL: { state: "PENDING", missing: 4, total: 12 },
        ATTENDANCE: { state: "PENDING" },
        END_OF_TERM: { state: "NOT_APPLICABLE" },
      }),
      hrefs,
    );
    expect(items.map((i) => i.id)).toEqual(["READING_LEVEL", "ATTENDANCE", "MOSY", "ARAL_PROFILING", "LLC"]);
    expect(items[0]).toMatchObject({ badge: "4 left", tone: "amber", href: "/reading", detail: "READING_LEVEL detail" });
    expect(items[1].badge).toBe("Not done");
    expect(items[2]).toMatchObject({ done: true, badge: null });
  });
});

describe("teacherTaskTally", () => {
  it("counts done tasks over the tasks that apply", () => {
    expect(
      teacherTaskTally(row({ MOSY: { state: "PENDING" }, END_OF_TERM: { state: "NOT_APPLICABLE" } })),
    ).toEqual({ done: 4, total: 5 });
  });
});
