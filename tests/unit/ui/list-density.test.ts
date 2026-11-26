import { afterEach, describe, expect, it } from "vitest";
import {
  getListViewPrefs,
  resetListViewPrefs,
  setListDensity,
  setListPageSize,
} from "@/lib/ui/list-view-prefs";

afterEach(resetListViewPrefs);

/** Row spacing is a per-list toolbar choice (owner decision 2026-11-27). */
describe("list row density", () => {
  it("starts unset, so the table uses its default spacing", () => {
    expect(getListViewPrefs("teachers").density).toBeUndefined();
  });

  it("remembers the choice for that list only and keeps the other prefs", () => {
    setListPageSize("teachers", 50);
    setListDensity("teachers", "compact");
    expect(getListViewPrefs("teachers")).toMatchObject({ pageSize: 50, density: "compact" });
    expect(getListViewPrefs("learners").density).toBeUndefined();
  });

  it("starts over on a new sign-in", () => {
    setListDensity("teachers", "comfortable");
    resetListViewPrefs();
    expect(getListViewPrefs("teachers").density).toBeUndefined();
  });
});
