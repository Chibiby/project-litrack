// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ID = "abcdefgh12";
const TEACHER = { role: "teacher" } as const;
const gpc = () => (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl;
const tag = () => document.head.querySelectorAll('script[src^="https://www.clarity.ms/tag/"]');
const go = (url: string) => window.history.pushState({}, "", url);

async function load() {
  vi.resetModules();
  return import("@/lib/clarity/recorder");
}

beforeEach(() => {
  document.head.innerHTML = "";
  delete window.clarity;
  Reflect.deleteProperty(navigator, "globalPrivacyControl");
});
afterEach(() => go("/"));

describe("syncClarity", () => {
  it("loads nothing on a page that is not recorded", async () => {
    const { syncClarity } = await load();
    go("/school-head/learners?q=Dela+Cruz");
    syncClarity(ID, TEACHER);
    expect(tag()).toHaveLength(0);
  });

  it("loads the tag once and forces our settings onto its start call", async () => {
    const { syncClarity } = await load();
    go("/teacher");
    syncClarity(ID, TEACHER);
    syncClarity(ID, TEACHER);
    expect(tag()).toHaveLength(1);
    window.clarity!("start", { projectId: ID, track: true, content: true });
    expect(window.clarity!.q!.at(-1)).toEqual([
      "start",
      expect.objectContaining({ projectId: ID, track: false, content: false, drop: ["q"] }),
    ]);
  });

  it("closes the gate on a private page, stops, and starts again with the same settings", async () => {
    const { syncClarity } = await load();
    go("/teacher");
    syncClarity(ID, TEACHER);
    window.clarity!("start", { projectId: ID });
    const live = Object.assign(vi.fn(), { v: "0.8.78" });
    window.clarity = live;
    expect(gpc()).toBe(false);

    go("/teacher/password");
    expect(gpc()).toBe(true); // before React has re-rendered, so a restart timer is refused
    syncClarity(ID, TEACHER);
    expect(live).toHaveBeenLastCalledWith("stop");

    go("/teacher/learners");
    syncClarity(ID, TEACHER);
    expect(gpc()).toBe(false);
    expect(live).toHaveBeenLastCalledWith("set", "role", "teacher");
    expect(live).toHaveBeenCalledWith("start", expect.objectContaining({ projectId: ID, content: false }));
  });

  it("keeps the gate closed after sign-out, even on a teacher address", async () => {
    const { syncClarity, stopClarity } = await load();
    go("/teacher");
    syncClarity(ID, TEACHER);
    const live = Object.assign(vi.fn(), { v: "0.8.78" });
    window.clarity = live;
    stopClarity();
    expect(live).toHaveBeenCalledWith("stop");
    expect(gpc()).toBe(true);
  });

  it("queues no stop while the library is still loading", async () => {
    const { syncClarity, stopClarity } = await load();
    go("/teacher");
    syncClarity(ID, TEACHER);
    stopClarity();
    syncClarity(ID, { ...TEACHER, testLab: true });
    expect(window.clarity!.q).toEqual([
      ["set", "role", "teacher"],
      ["set", "role", "teacher"],
      ["set", "source", "test-lab"],
    ]);
  });

  it("never loads for a browser with Global Privacy Control on", async () => {
    Object.defineProperty(navigator, "globalPrivacyControl", { configurable: true, value: true });
    const { syncClarity } = await load();
    go("/teacher");
    syncClarity(ID, TEACHER);
    expect(tag()).toHaveLength(0);
    expect(window.clarity).toBeUndefined();
  });
});
