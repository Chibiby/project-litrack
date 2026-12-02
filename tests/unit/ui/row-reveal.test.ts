import { describe, expect, it } from "vitest";
import * as React from "react";
import { childRowKeys, planRowReveal, rowRevealDelay } from "@/components/ui/reveal-children";

/**
 * Table and list rows reveal one by one on first load, page, tab, sort,
 * filter and page-size changes (owner 2026-12-02), at a 60 ms step capped at
 * 1.2 s; a small save on the same URL reveals only the new rows.
 */
describe("rowRevealDelay", () => {
  it("steps 60 ms per row", () => {
    expect(rowRevealDelay(0)).toBe(0);
    expect(rowRevealDelay(1)).toBe(60);
    expect(rowRevealDelay(5)).toBe(300);
  });

  it("caps the last start at 1.2 s", () => {
    expect(rowRevealDelay(20)).toBe(1200);
    expect(rowRevealDelay(100)).toBe(1200);
  });
});

describe("planRowReveal", () => {
  it("reveals every row on first load", () => {
    expect(planRowReveal(null, ["a", "b"], false)).toBe("all");
  });

  it("reveals nothing when there are no rows", () => {
    expect(planRowReveal(null, [], false)).toBe("none");
  });

  it("reveals every row on a new page (no shared rows)", () => {
    expect(planRowReveal(["a", "b"], ["c", "d"], false)).toBe("all");
  });

  it("reveals every row when the URL changed, even with shared rows", () => {
    expect(planRowReveal(["a", "b", "c"], ["a", "b", "c", "d"], true)).toBe("all");
  });

  it("reveals every row on a re-sort", () => {
    expect(planRowReveal(["a", "b", "c"], ["c", "b", "a"], false)).toBe("all");
  });

  it("reveals only the new row after a save on the same URL", () => {
    const plan = planRowReveal(["a", "b"], ["new", "a", "b"], false);
    expect(plan).toEqual(new Set(["new"]));
  });

  it("leaves the list still when one row leaves", () => {
    expect(planRowReveal(["a", "b", "c"], ["a", "c"], false)).toBe("none");
  });

  it("replays when many rows leave at once", () => {
    expect(planRowReveal(["a", "b", "c", "d", "e"], ["a", "e"], false)).toBe("all");
  });

  it("replays when many rows arrive at once (a bigger page size)", () => {
    expect(planRowReveal(["a", "b"], ["a", "b", "c", "d", "e"], false)).toBe("all");
  });
});

describe("childRowKeys", () => {
  it("gives the same rows the same keys, and new rows new ones", () => {
    const row = (key: string) => React.createElement("tr", { key });
    const before = childRowKeys([row("a"), row("b")]);
    expect(childRowKeys([row("a"), row("b")])).toEqual(before);
    expect(childRowKeys([row("c"), row("d")])).not.toEqual(before);
    expect(new Set(childRowKeys([row("a"), row("b")])).size).toBe(2);
  });
});
