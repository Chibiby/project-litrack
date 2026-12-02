import { describe, expect, it } from "vitest";
import { partitionSections } from "@/components/summary/section-parts";

describe("partitionSections", () => {
  it("keeps a short facet in one part", () => {
    expect(partitionSections(0)).toEqual([]);
    expect(partitionSections(1)).toEqual([[0, 1]]);
    expect(partitionSections(3)).toEqual([[0, 3]]);
  });

  it("puts the first two tables in a part of their own, then splits the rest evenly", () => {
    expect(partitionSections(4)).toEqual([[0, 2], [2, 4]]);
    expect(partitionSections(6)).toEqual([[0, 2], [2, 6]]);
    expect(partitionSections(7)).toEqual([[0, 2], [2, 5], [5, 7]]);
  });

  it("never makes more than four parts (learners: 13 tables)", () => {
    expect(partitionSections(13)).toEqual([[0, 2], [2, 6], [6, 10], [10, 13]]);
    const many = partitionSections(40);
    expect(many).toHaveLength(4);
    expect(many[0]).toEqual([0, 2]);
    expect(many.at(-1)![1]).toBe(40);
  });

  it("covers every table once, in order", () => {
    for (let n = 0; n <= 30; n++) {
      const flat = partitionSections(n).flatMap(([a, b]) => Array.from({ length: b - a }, (_, i) => a + i));
      expect(flat).toEqual(Array.from({ length: n }, (_, i) => i));
    }
  });
});
