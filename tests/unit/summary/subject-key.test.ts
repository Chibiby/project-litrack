import { describe, expect, it } from "vitest";
import { compareSubjectLabels, subjectKey, subjectLabel } from "@/lib/summary/shape/subject-key";

describe("subjectKey (T16)", () => {
  it("keys a seeded subject by its learning area, however it was renamed", () => {
    expect(subjectKey({ legacyArea: "ENGLISH", name: "English 4", legacySubject: null })).toBe("area:ENGLISH");
    expect(subjectKey({ legacyArea: "ENGLISH", name: "Ingles", legacySubject: null })).toBe("area:ENGLISH");
  });

  it("keys a school-made subject by its folded name", () => {
    expect(subjectKey({ legacyArea: null, name: "  Reading   Literacy ", legacySubject: null })).toBe(
      "name:reading literacy"
    );
    expect(subjectKey({ legacyArea: null, name: "READING LITERACY", legacySubject: null })).toBe(
      "name:reading literacy"
    );
  });

  it("merges a school-made subject named like an area into that area", () => {
    const key = (name: string) => subjectKey({ legacyArea: null, name, legacySubject: null });
    expect(key("English")).toBe("area:ENGLISH");
    expect(key(" filipino ")).toBe("area:FILIPINO");
    expect(key("Math")).toBe("area:MATHEMATICS");
    expect(key("MATHEMATICS")).toBe("area:MATHEMATICS");
    expect(key("Makabansa")).toBe("area:ARALING_PANLIPUNAN");
    expect(key("Araling Panlipunan / Makabansa")).toBe("area:ARALING_PANLIPUNAN");
    expect(key("VALUES EDUCATION")).toBe("area:EDUKASYON_SA_PAGPAPAKATAO");
    expect(key("GMRC")).toBe("area:EDUKASYON_SA_PAGPAPAKATAO");
    expect(key("EPP")).toBe("area:TLE");
    expect(key("TLE / EPP")).toBe("area:TLE");
    expect(key("MAPEH.")).toBe("area:MAPEH");
  });

  it("joins one school subject spelled several ways", () => {
    const key = (name: string) => subjectKey({ legacyArea: null, name, legacySubject: null });
    expect(key("Entrepreneur")).toBe("name:entrepreneurship");
    expect(key("ENTREPRENEURSHIP")).toBe("name:entrepreneurship");
    expect(key("ICF 7")).toBe("name:icf");
    expect(key("icf")).toBe("name:icf");
    expect(key("Tech Draw")).toBe("name:technical drawing");
    expect(key("TVE / TLE")).toBe("name:tve");
    expect(subjectLabel("name:icf", new Map([["ICF 7", 9]]))).toBe("ICF");
  });

  it("keeps a subject with no known area name apart", () => {
    expect(subjectKey({ legacyArea: null, name: "Journalism", legacySubject: null })).toBe("name:journalism");
    expect(subjectKey({ legacyArea: null, name: "Reading and Literacy", legacySubject: null })).toBe(
      "name:reading and literacy"
    );
  });

  it("falls back to the legacy TermGrade subject", () => {
    expect(subjectKey({ legacyArea: null, name: null, legacySubject: "SCIENCE" })).toBe("area:SCIENCE");
    expect(subjectKey({ legacyArea: null, name: null, legacySubject: null })).toBeNull();
  });
});

describe("subjectLabel", () => {
  it("uses the learning-area label for an area key", () => {
    expect(subjectLabel("area:ARALING_PANLIPUNAN", new Map())).toBe("Araling Panlipunan / Makabansa");
    expect(subjectLabel("area:EDUKASYON_SA_PAGPAPAKATAO", new Map())).toBe("GMRC / Values Education");
    expect(subjectLabel("area:TLE", new Map())).toBe("TLE / EPP");
    expect(subjectLabel("area:ENGLISH", new Map())).toBe("English");
  });

  it("uses the most common spelling for a name key", () => {
    const spellings = new Map([
      ["Reading literacy", 3],
      ["Reading Literacy", 9],
    ]);
    expect(subjectLabel("name:reading literacy", spellings)).toBe("Reading Literacy");
  });
});

describe("compareSubjectLabels", () => {
  const sorted = (labels: string[]) => [...labels].sort(compareSubjectLabels);

  it("follows the owner's order for Grade 3", () => {
    expect(sorted(["Makabansa", "GMRC", "Science", "Math", "English", "Filipino"])).toEqual([
      "Filipino", "English", "Math", "Science", "GMRC", "Makabansa",
    ]);
  });

  it("follows the owner's order for Grades 4 to 6, however the subject is spelled", () => {
    expect(
      sorted(["MAPEH", "TLE/EPP", "values education", "Araling Panlipunan", "Science", "Mathematics", "English", "Filipino"])
    ).toEqual([
      "Filipino", "English", "Mathematics", "Science", "Araling Panlipunan", "values education", "TLE/EPP", "MAPEH",
    ]);
  });

  it("orders the merged labels with their subjects", () => {
    expect(
      sorted(["TLE / EPP", "GMRC / Values Education", "Araling Panlipunan / Makabansa", "Science"])
    ).toEqual(["Science", "Araling Panlipunan / Makabansa", "GMRC / Values Education", "TLE / EPP"]);
  });

  it("puts subjects the list does not name last, A to Z", () => {
    expect(sorted(["Journalism", "ALIVE", "MAPEH"])).toEqual(["MAPEH", "ALIVE", "Journalism"]);
  });
});
