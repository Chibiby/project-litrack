import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { AdminBento } from "@/lib/dashboard/admin-bento";

vi.mock("@/components/dashboard/admin/bento-controls", () => ({
  SchoolYearPicker: ({ value }: { value: string }) => <span>picker {value}</span>,
  EnrolledExportButton: () => <button type="button">Export</button>,
}));

import { AdminBentoStats } from "@/components/dashboard/admin/bento-stats";

const bento = (over: Partial<AdminBento> = {}): AdminBento => ({
  schoolYear: "2026-2027",
  schoolYearOptions: ["2026-2027", "2025-2026"],
  isCurrent: true,
  counts: {
    enrolledLearners: 103350,
    aralLearners: 42785,
    aralTutors: 4015,
    completeDataSchools: 1,
    noDataSchools: 2,
    notUpdatedSchools: 282,
    discrepancySchools: 259,
  },
  chips: {},
  learnersPerTutor: 10.7,
  checkedSchools: 544,
  schools: { live: 340, active: 333 },
  ...over,
});

afterEach(cleanup);

describe("AdminBentoStats", () => {
  it("shows every figure, the per-tutor average and the picker", () => {
    render(<AdminBentoStats bento={bento()} />);
    // Each count is drawn twice: the visible digits and the screen-reader copy.
    // With no card fade to wait for (no Web Animations here), both hold the
    // final figure at once.
    expect(screen.getAllByText("103,350")).toHaveLength(2);
    expect(screen.getAllByText("42,785")).toHaveLength(2);
    expect(screen.getByText("10.7")).toBeTruthy();
    expect(screen.getByText("picker 2026-2027")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Manage" }).getAttribute("href")).toBe("/admin/management/learners");
  });

  it("links each compliance tile to its list", () => {
    render(<AdminBentoStats bento={bento()} />);
    expect(screen.getByRole("link", { name: /Not updated/ }).getAttribute("href")).toContain("flag=NOT_UPDATED");
    expect(screen.getByRole("link", { name: /Discrepancies/ }).getAttribute("href")).toContain("flag=DISCREPANCIES");
    expect(screen.getByRole("link", { name: /Active schools/ }).getAttribute("href")).toBe("/admin/management/schools");
  });

  it("shows each compliance figure's share of the schools checked", () => {
    render(<AdminBentoStats bento={bento()} />);
    const notUpdated = screen.getByRole("link", { name: /Not updated/ });
    expect(within(notUpdated).getByText(/52% of 544/)).toBeTruthy();
  });

  it("leaves the compliance shares out when the schools checked are unknown", () => {
    render(<AdminBentoStats bento={bento({ checkedSchools: null })} />);
    // Only the Active schools row keeps its share (of live schools).
    expect(screen.getAllByText(/% of/)).toHaveLength(1);
  });

  it("shows active schools against live schools, with the inactive count", () => {
    render(<AdminBentoStats bento={bento()} />);
    const active = screen.getByRole("link", { name: /Active schools/ });
    expect(within(active).getAllByText("333")).toHaveLength(2);
    expect(within(active).getByText(/98% of 340/)).toBeTruthy();
    expect(within(active).getByText("Last 30 days · 7 not active")).toBeTruthy();
  });

  it("draws a chip with its direction for screen readers", () => {
    render(
      <AdminBentoStats
        bento={bento({
          chips: {
            enrolledLearners: { direction: "up", amount: "5%", tone: "good" },
            notUpdatedSchools: { direction: "down", amount: "3", tone: "good" },
          },
        })}
      />
    );
    const notUpdated = screen.getByRole("link", { name: /Not updated/ });
    expect(within(notUpdated).getByText(/Down/)).toBeTruthy();
    expect(within(notUpdated).getByText("since last week")).toBeTruthy();
    expect(screen.getAllByText("No trend yet").length).toBeGreaterThan(0);
  });

  it("says Not recorded under a past year's missing figure", () => {
    render(
      <AdminBentoStats
        bento={bento({
          schoolYear: "2025-2026",
          isCurrent: false,
          learnersPerTutor: null,
          checkedSchools: null,
          counts: {
            enrolledLearners: 900,
            aralLearners: null,
            aralTutors: null,
            completeDataSchools: null,
            noDataSchools: null,
            notUpdatedSchools: null,
            discrepancySchools: null,
          },
        })}
      />
    );
    expect(screen.getByText("End of S.Y. 2025-2026")).toBeTruthy();
    expect(screen.getAllByText("Not recorded").length).toBe(6);
  });
});
