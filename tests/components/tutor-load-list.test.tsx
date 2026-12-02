import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { TutorLoadList } from "@/components/dashboard/admin/tutor-load-list";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), prefetch: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/admin",
  useSearchParams: () => new URLSearchParams(),
}));

/**
 * The dashboard's "Most ARAL learners per tutor" card scrolls on a desktop
 * and pages five schools at a time on phones and tablets (owner 2026-12-02).
 */
const rows = Array.from({ length: 12 }, (_, i) => ({
  schoolId: `s${i + 1}`,
  name: `School ${i + 1}`,
  learners: 50 - i,
  tutors: 3,
  perTutor: (50 - i) / 3,
}));

afterEach(cleanup);

const paged = () => screen.getByRole("list", { name: /page \d+ of \d+/ });

describe("TutorLoadList", () => {
  it("keeps every school in the desktop scroll list", () => {
    render(<TutorLoadList rows={rows} />);
    const desktop = screen.getByRole("list", { name: "Most ARAL learners per tutor" });
    expect(within(desktop).getAllByRole("listitem")).toHaveLength(12);
  });

  it("shows five schools per page with a pager on smaller screens", () => {
    render(<TutorLoadList rows={rows} />);
    expect(within(paged()).getAllByRole("listitem")).toHaveLength(5);
    expect(within(paged()).getByText("School 1")).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Most ARAL learners per tutor pages" })).toBeTruthy();
  });

  it("moves to the last page, which holds the remaining two", () => {
    render(<TutorLoadList rows={rows} />);
    const nav = screen.getByRole("navigation", { name: "Most ARAL learners per tutor pages" });
    fireEvent.click(within(nav).getByRole("button", { name: /3/ }));
    expect(within(paged()).getAllByRole("listitem")).toHaveLength(2);
    expect(within(paged()).getByText("School 12")).toBeTruthy();
  });

  it("shows no pager when five or fewer schools", () => {
    render(<TutorLoadList rows={rows.slice(0, 5)} />);
    expect(screen.queryByRole("navigation")).toBeNull();
  });
});
