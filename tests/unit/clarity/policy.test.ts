import { describe, expect, it } from "vitest";
import { clarityProjectId, isRecordable, privateStartConfig } from "@/lib/clarity/policy";

describe("isRecordable", () => {
  it.each([
    ["/teacher", ""],
    ["/teacher/aral/profiling", "?page=2"],
    ["/teacher/grade/g1/learners/l1", ""],
    ["/school-head", ""],
    ["/school-head/reports", "?term=FIRST"],
    ["/teacher/profiling", ""],
    ["/district/schools", ""],
    ["/admin", ""],
    ["/admin/management/teachers", "?page=2"],
  ])("records %s%s", (path, search) => expect(isRecordable(path, search)).toBe(true));

  it.each([
    ["/login", ""],
    ["/admin/login", ""],
    ["/admin/database", ""],
    ["/admin/accounts", ""],
    ["/admin/errors", ""],
    ["/admin/management/schools", "?q=Santos"],
    ["/district/settings/security", ""],
    ["/teachers", ""],
    ["/account/set-password", "?token=x"],
    ["/teacher/password", ""],
    ["/teacher/settings/security", ""],
    ["/teacher/grade/g1/import", ""],
    ["/school-head/profile", ""],
    ["/school-head/audit", ""],
    ["/school-head/learners", "?q=Dela+Cruz"],
    ["/teacher/learners", "?page=2&q=Ana"],
  ])("never records %s%s", (path, search) => expect(isRecordable(path, search)).toBe(false));
});

describe("clarityProjectId", () => {
  it("is off when unset, blank or malformed", () => {
    expect(clarityProjectId("")).toBeNull();
    expect(clarityProjectId("  ")).toBeNull();
    expect(clarityProjectId("off")).toBeNull();
    expect(clarityProjectId("abc/../x")).toBeNull();
  });
  it("accepts a real-looking ID", () => expect(clarityProjectId(" 5d33h83k71 ")).toBe("5d33h83k71"));
});

describe("privateStartConfig", () => {
  it("overrides loose dashboard settings and keeps the rest", () => {
    expect(
      privateStartConfig({ projectId: "p", upload: "u", track: true, content: true, unmask: ["H1"], cookies: ["_clck"] })
    ).toEqual({ projectId: "p", upload: "u", track: false, content: false, unmask: [], cookies: [], drop: ["q"], fraud: false, checksum: [] });
  });
});
