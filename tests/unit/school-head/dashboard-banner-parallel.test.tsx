import { describe, expect, it, vi } from "vitest";
import type { ReactElement } from "react";
import { readFileSync } from "node:fs";
import path from "node:path";

const overview = vi.fn();
const bento = vi.fn();

vi.mock("@/lib/dashboard/school-head-overview", () => ({
  getSchoolHeadOverview: (...a: unknown[]) => overview(...a),
  buildSchoolHeadAttention: () => [],
  buildSchoolHeadDoneItems: () => [],
}));
vi.mock("@/lib/dashboard/school-head-bento", () => ({
  getSchoolHeadBento: (...a: unknown[]) => bento(...a),
}));
vi.mock("@/lib/monitoring/load", () => ({ getMonitoringCounts: async () => null }));
vi.mock("@/lib/transfers/notify", () => ({ countIncomingTransfers: async () => 0 }));
vi.mock("@/lib/auth/auth-session", () => ({ getAuthSession: async () => null }));

import { loadSchoolHeadDashboard } from "@/components/dashboard/school-head/dashboard-body";
import type { SchoolHeadView } from "@/components/school-head/school-head-page";

const view = { schoolId: "s1", isSuperAdminView: false } as unknown as SchoolHeadView;

const data = {
  todayKey: "2026-10-03",
  activeYear: null,
  gradeCount: 0,
  sectionCount: 0,
  adviserlessSections: [],
};

describe("loadSchoolHeadDashboard bannerSrc", () => {
  it("starts its own queries before a pending banner promise resolves, then uses the resolved value", async () => {
    overview.mockResolvedValue(data);
    bento.mockResolvedValue(null);
    let resolveBanner!: (v: string) => void;
    const banner = new Promise<string>((r) => {
      resolveBanner = r;
    });

    const pending = loadSchoolHeadDashboard({ view, displayName: "Ana", bannerSrc: banner });
    await Promise.resolve();
    expect(overview).toHaveBeenCalledWith("s1");

    resolveBanner("/brand/banner-x.webp");
    const { hero } = await pending;
    // The figures load for the same school once the overview is in.
    expect(bento).toHaveBeenCalledWith("s1");
    expect((hero as ReactElement<{ bannerSrc: string }>).props.bannerSrc).toBe(
      "/brand/banner-x.webp"
    );
  });

  it("still accepts a plain string", async () => {
    overview.mockResolvedValue(data);
    bento.mockResolvedValue(null);
    const { hero } = await loadSchoolHeadDashboard({
      view,
      displayName: "Ana",
      bannerSrc: "/brand/plain.webp",
    });
    expect((hero as ReactElement<{ bannerSrc: string }>).props.bannerSrc).toBe(
      "/brand/plain.webp"
    );
  });

  // Owner 2026-12-01: the hero uses the Super Admin dashboard's banner art, so
  // the page no longer reads the head's profile before rendering.
  it("page passes the shared banner art and reads no profile for it", () => {
    const page = readFileSync(
      path.resolve(__dirname, "../../../src/app/school-head/(app)/page.tsx"),
      "utf8"
    );
    expect(page).toContain("const bannerSrc = teacherBannerSrc(null);");
    expect(page).toContain("bannerSrc,");
    expect(page).not.toMatch(/schoolHeadProfile/);
  });
});
