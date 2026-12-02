import { describe, expect, it } from "vitest";
import { packRows, unpackRows } from "@/lib/summary/raw-pack";

/** What the cache does to a value: a JSON round trip. */
const viaCache = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

describe("packRows / unpackRows", () => {
  it("round-trips count rows exactly, nulls and order included", () => {
    const rows = [
      { school_id: "s1", gt: "GRADE_1", field: "gender", bucket: "MALE", count: 4 },
      { school_id: "s2", gt: null, field: "gender", bucket: null, count: 1 },
      { school_id: "s1", gt: "GRADE_1", field: "age", bucket: "7", count: 12 },
    ];
    expect(unpackRows(viaCache(packRows(rows)))).toEqual(rows);
  });

  it("round-trips mixed columns: numbers, booleans, arrays, a mostly-null string column", () => {
    const rows = [
      { kind: "roster", school_id: "s1", grade_level_id: "g1", ok: true, n: 1.5, tags: ["a", "b"] },
      { kind: "holiday", school_id: null, grade_level_id: "g1", ok: false, n: 0, tags: [] },
      { kind: "roster", school_id: "s3", grade_level_id: null, ok: null, n: null, tags: null },
    ];
    expect(unpackRows(viaCache(packRows(rows)))).toEqual(rows);
  });

  it("keeps rows whose keys differ row to row as they are", () => {
    const rows = [{ school_id: "s1", a: 1 }, { school_id: "s2", b: 2 }];
    expect(unpackRows(viaCache(packRows(rows)))).toEqual(rows);
  });

  it("handles no rows", () => {
    expect(unpackRows(viaCache(packRows([])))).toEqual([]);
  });

  it("stores a repeated-string table in well under a fifth of its JSON size", () => {
    const rows = Array.from({ length: 5000 }, (_, i) => ({
      school_id: `cmabcdefghijklmnopqrstuv${i % 300}`,
      gt: `GRADE_${i % 12}`,
      field: ["age", "gender", "englishProfile", "filipinoProfile"][i % 4]!,
      bucket: ["INDEPENDENT", "INSTRUCTIONAL", "FRUSTRATION_HIGH_EMERGENT", null][i % 4]!,
      count: i % 40,
    }));
    const plain = JSON.stringify(rows).length;
    const packed = JSON.stringify(packRows(rows)).length;
    expect(packed).toBeLessThan(plain / 5);
  });
});
