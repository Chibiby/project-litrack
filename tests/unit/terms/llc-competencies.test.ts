import { describe, expect, it } from "vitest";
import { llcCompetencyList } from "@/lib/terms/llc-competencies";

const labels = (subject: string, grade: string) =>
  (llcCompetencyList(subject, grade, "FIRST") ?? []).flatMap((g) => g.items.map((c) => c.label));

describe("llcCompetencyList", () => {
  it("gives Filipino in Grades 1 to 3 the Language and Reading and Literacy list", () => {
    for (const grade of ["G1", "G2", "G3"]) {
      const list = llcCompetencyList("Filipino", grade, "FIRST");
      expect(list?.[0].heading).toBe("Language: Language for Interacting with Others");
      expect(list?.some((g) => g.heading.startsWith("Reading and Literacy:"))).toBe(true);
    }
  });

  it("gives English in Grades 2 and 3 their own lists", () => {
    expect(labels("English", "G2")).toContain("Segment onset and rime.");
    expect(labels("English", "G3")).toContain("Identify synonyms and antonyms.");
    expect(labels("English", "G2")).not.toContain("Identify synonyms and antonyms.");
  });

  it("keeps the form typed where no list exists", () => {
    expect(llcCompetencyList("English", "G1", "FIRST")).toBeNull();
    expect(llcCompetencyList("Filipino", "G4", "FIRST")).toBeNull();
    expect(llcCompetencyList("Filipino", "G1", "SECOND")).toBeNull();
    expect(llcCompetencyList("Filipino", "G1", "THIRD")).toBeNull();
  });

  it("matches the subject name loosely", () => {
    expect(llcCompetencyList("  filipino ", "G2", "FIRST")).not.toBeNull();
  });

  it("saves each competency as one line its parts included, within the 500-character limit", () => {
    for (const [s, g] of [["Filipino", "G1"], ["English", "G2"], ["English", "G3"]]) {
      const all = labels(s, g);
      expect(new Set(all).size).toBe(all.length);
      for (const l of all) expect(l.length).toBeLessThanOrEqual(500);
    }
    expect(labels("English", "G3")).toEqual(
      expect.arrayContaining([
        "Identify problem and solution. (Stories)",
        "Identify problem and solution. (Informational Texts)",
      ])
    );
    expect(labels("English", "G3")).toContain(
      "Identify in a compound sentence: Independent clauses; Coordinating conjunctions; Doers and actions in each clause"
    );
  });
});
