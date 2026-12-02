import { describe, expect, it } from "vitest";
import {
  schoolTrendChips,
  schoolTrendPruneBefore,
  schoolTrendWindow,
  type SchoolTrendCounts,
} from "@/lib/dashboard/school-trend-shape";

const base: SchoolTrendCounts = {
  enrolledLearners: 80,
  aralLearners: 16,
  aralTutors: 4,
  assignedAralLearners: 16,
  compliantTeachers: 10,
  activeTeachers: 12,
  tutorsBehind: 3,
  discrepancies: 8,
};

describe("schoolTrendWindow", () => {
  it("takes a baseline 7 to 13 days back", () => {
    expect(schoolTrendWindow("2026-12-03")).toEqual({ from: "2026-11-20", to: "2026-11-26" });
  });

  it("prunes rows older than 30 days", () => {
    expect(schoolTrendPruneBefore("2026-12-03")).toBe("2026-11-03");
  });
});

describe("schoolTrendChips", () => {
  it("shows no chip without a baseline", () => {
    expect(schoolTrendChips(base, null)).toEqual({});
  });

  it("words learner totals as a percentage and teacher counts as counts", () => {
    const chips = schoolTrendChips(
      { ...base, enrolledLearners: 86, compliantTeachers: 12 },
      base,
    );
    expect(chips.enrolledLearners).toEqual({ direction: "up", amount: "7.5%", tone: "good" });
    expect(chips.compliantTeachers).toEqual({ direction: "up", amount: "2", tone: "good" });
  });

  it("reads a drop in tutors behind and discrepancies as good news", () => {
    const chips = schoolTrendChips({ ...base, tutorsBehind: 1, discrepancies: 9 }, base);
    expect(chips.tutorsBehind).toEqual({ direction: "down", amount: "2", tone: "good" });
    expect(chips.discrepancies).toEqual({ direction: "up", amount: "1", tone: "bad" });
  });

  it("keeps learners per tutor neutral and skips it without tutors", () => {
    const up = schoolTrendChips({ ...base, assignedAralLearners: 20 }, base);
    expect(up.learnersPerTutor).toEqual({ direction: "up", amount: "25%", tone: "neutral" });
    const none = schoolTrendChips(base, { ...base, aralTutors: 0 });
    expect(none.learnersPerTutor).toBeUndefined();
  });

  it("shows a count when the baseline was 0", () => {
    const chips = schoolTrendChips({ ...base, aralLearners: 5 }, { ...base, aralLearners: 0 });
    expect(chips.aralLearners).toEqual({ direction: "up", amount: "5", tone: "good" });
  });
});
