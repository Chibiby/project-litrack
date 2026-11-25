import { describe, expect, it } from "vitest";
import {
  monthKeysBetween,
  shapeReadingTrend,
  type ReadingTrendRow,
} from "@/lib/dashboard/admin-bento-shape";

describe("monthKeysBetween", () => {
  it("lists every month across a year boundary, inclusive", () => {
    expect(monthKeysBetween("2026-11", "2027-02")).toEqual([
      "2026-11",
      "2026-12",
      "2027-01",
      "2027-02",
    ]);
  });

  it("is empty when the start is after the end", () => {
    expect(monthKeysBetween("2026-12", "2026-11")).toEqual([]);
  });
});

describe("shapeReadingTrend", () => {
  const row = (
    month: string,
    language: ReadingTrendRow["language"],
    level: string,
    learners: number
  ): ReadingTrendRow => ({ month, language, level, learners });

  it("joins the grade-specific names of one rung onto one line", () => {
    const [point] = shapeReadingTrend(
      [
        // Kinder Level 0 and the Low Emergent / Non-decoder value share line 1.
        row("2026-09", "FILIPINO", "NON_DECODER_LOW_EMERGENT", 10),
        row("2026-09", "FILIPINO", "CANNOT_NAME_SOUND_LETTERS", 4),
        // Developing, Transitioning, legacy combined and CV blending share line 3.
        row("2026-09", "FILIPINO", "DEVELOPING", 1),
        row("2026-09", "FILIPINO", "TRANSITIONING", 2),
        row("2026-09", "FILIPINO", "INSTRUCTIONAL_DEVELOPING", 3),
        row("2026-09", "FILIPINO", "CV_BLENDING", 5),
        row("2026-09", "FILIPINO", "LETTER_LEVEL", 6),
        row("2026-09", "FILIPINO", "CVC_BLENDING", 7),
      ],
      ["2026-09"]
    );
    expect(point).toEqual({ month: "2026-09", tier1: 14, tier2: 6, tier3: 11, tier4: 7 });
  });

  it("shows the higher of the Filipino and English counts per line", () => {
    const [point] = shapeReadingTrend(
      [
        row("2026-10", "FILIPINO", "FRUSTRATION_HIGH_EMERGENT", 8),
        row("2026-10", "ENGLISH", "FRUSTRATION_HIGH_EMERGENT", 12),
        row("2026-10", "FILIPINO", "INDEPENDENT_GRADE_READY", 9),
        row("2026-10", "ENGLISH", "INDEPENDENT_GRADE_READY", 3),
      ],
      ["2026-10"]
    );
    expect(point).toMatchObject({ tier2: 12, tier4: 9 });
  });

  it("gives months with no records zeros and ignores unknown values", () => {
    expect(
      shapeReadingTrend([row("2026-09", "FILIPINO", "SOMETHING_NEW", 5)], ["2026-09", "2026-10"])
    ).toEqual([
      { month: "2026-09", tier1: 0, tier2: 0, tier3: 0, tier4: 0 },
      { month: "2026-10", tier1: 0, tier2: 0, tier3: 0, tier4: 0 },
    ]);
  });
});
