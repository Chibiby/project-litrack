import { describe, expect, it } from "vitest";
import {
  growthBaselineKey,
  growthChip,
  growthChips,
  learnersPerTutor,
  pickCurrentSchoolYear,
  schoolYearOptions,
  type BentoCounts,
} from "@/lib/dashboard/admin-bento-shape";

const counts = (over: Partial<BentoCounts> = {}): BentoCounts => ({
  enrolledLearners: 1000,
  aralLearners: 200,
  aralTutors: 20,
  completeDataSchools: 10,
  noDataSchools: 5,
  notUpdatedSchools: 4,
  discrepancySchools: 3,
  ...over,
});

describe("growthChip", () => {
  it("shows learner figures as a percentage, green when they rise", () => {
    expect(growthChip("enrolledLearners", 1050, 1000)).toEqual({ direction: "up", amount: "5%", tone: "good" });
    expect(growthChip("aralLearners", 190, 200)).toEqual({ direction: "down", amount: "5%", tone: "bad" });
  });

  it("shows school counts as a count, green when a problem count drops", () => {
    expect(growthChip("noDataSchools", 2, 5)).toEqual({ direction: "down", amount: "3", tone: "good" });
    expect(growthChip("discrepancySchools", 4, 3)).toEqual({ direction: "up", amount: "1", tone: "bad" });
    expect(growthChip("completeDataSchools", 12, 10)).toEqual({ direction: "up", amount: "2", tone: "good" });
  });

  it("is neutral when nothing changed", () => {
    expect(growthChip("aralTutors", 20, 20)).toEqual({ direction: "flat", amount: "0%", tone: "neutral" });
  });

  it("falls back to a count when the baseline was zero", () => {
    expect(growthChip("aralTutors", 4, 0)).toEqual({ direction: "up", amount: "4", tone: "good" });
  });

  it("rounds small and large percentages readably", () => {
    expect(growthChip("enrolledLearners", 1012, 1000).amount).toBe("1.2%");
    expect(growthChip("enrolledLearners", 1000, 999).amount).toBe("0.1%");
    expect(growthChip("enrolledLearners", 100001, 100000).amount).toBe("<0.1%");
    expect(growthChip("enrolledLearners", 1234, 1000).amount).toBe("23%");
  });
});

describe("growthChips", () => {
  it("has no chips without a baseline", () => {
    expect(growthChips(counts(), null)).toEqual({});
  });

  it("has one chip per figure present", () => {
    const chips = growthChips({ enrolledLearners: 1100 }, counts());
    expect(Object.keys(chips)).toEqual(["enrolledLearners"]);
    expect(chips.enrolledLearners?.amount).toBe("10%");
  });
});

describe("growthBaselineKey", () => {
  it("is seven days back, across a month end", () => {
    expect(growthBaselineKey("2026-12-03")).toBe("2026-11-26");
  });
});

describe("learnersPerTutor", () => {
  it("is one decimal, and null with no tutor", () => {
    expect(learnersPerTutor(200, 30)).toBe(6.7);
    expect(learnersPerTutor(5, 0)).toBeNull();
  });
});

describe("school year", () => {
  it("picks the label most schools have active, the later one on a tie", () => {
    expect(
      pickCurrentSchoolYear([
        { label: "2025-2026", schools: 3 },
        { label: "2026-2027", schools: 300 },
      ])
    ).toBe("2026-2027");
    expect(
      pickCurrentSchoolYear([
        { label: "2025-2026", schools: 2 },
        { label: "2026-2027", schools: 2 },
      ])
    ).toBe("2026-2027");
    expect(pickCurrentSchoolYear([])).toBeNull();
  });

  it("lists every label once, newest first", () => {
    expect(schoolYearOptions(["2024-2025", "2026-2027", "2024-2025"], "2025-2026")).toEqual([
      "2026-2027",
      "2025-2026",
      "2024-2025",
    ]);
  });
});

describe("perTutorChip", () => {
  it("is neutral either way, and absent without tutors", async () => {
    const { perTutorChip } = await import("@/lib/dashboard/admin-bento-shape");
    expect(perTutorChip(counts({ aralLearners: 220 }), counts())).toEqual({
      direction: "up",
      amount: "10%",
      tone: "neutral",
    });
    expect(perTutorChip(counts(), counts({ aralTutors: 0 }))).toBeNull();
    expect(perTutorChip(counts(), null)).toBeNull();
  });
});
