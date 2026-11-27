import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * Admin Schools in the Teachers layout (owner request 2026-11-27): a row click
 * shows the school in a panel beside the table, and the row controls live in
 * that panel instead of an actions column.
 */

beforeAll(() => {
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  window.HTMLElement.prototype.hasPointerCapture = vi.fn();
  window.HTMLElement.prototype.releasePointerCapture = vi.fn();
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  // The panel is an <aside> on desktop widths.
  window.matchMedia = ((query: string) => ({
    matches: true,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), prefetch: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/admin/management/schools",
  useSearchParams: () => new URLSearchParams(""),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/actions/school", () => ({ deleteSchool: vi.fn(), regenerateSchoolHeadCredential: vi.fn() }));
vi.mock("@/lib/actions/school-management", () => ({ setSchoolActive: vi.fn() }));
vi.mock("@/lib/actions/admin-list-export", () => ({ exportAdminSchoolsList: vi.fn() }));

const { SchoolsTable } = await import("@/components/schools-table");
const { TooltipProvider } = await import("@/components/ui/tooltip");

const SCHOOL = {
  id: "school-1",
  name: "Maitum Central ES",
  schoolIdCode: "130554",
  region: "Region XII",
  division: "Sarangani",
  district: "Maitum 2",
  isActive: true,
  isDemo: false,
  users: 12,
  learners: 345,
};

const LIST = { page: 1, totalPages: 1, totalCount: 1, pageSize: 20, q: "", region: "", status: "" as const };

afterEach(() => cleanup());

describe("SchoolsTable toolbar layout — row preview", () => {
  it("opens the picked school in the side panel with its controls", () => {
    render(
      <TooltipProvider>
        <SchoolsTable toolbar schools={[SCHOOL]} list={LIST} />
      </TooltipProvider>
    );
    const table = document.querySelector("table") as HTMLElement;
    expect(within(table).queryByText("Actions")).toBeNull();

    const panel = screen.getByRole("complementary", { name: "Selected school" });
    expect(within(panel).getByText("No school selected")).not.toBeNull();

    const name = within(table).getByRole("button", { name: "Maitum Central ES" });
    fireEvent.click(name);

    expect(name.getAttribute("aria-pressed")).toBe("true");
    expect(within(panel).getByRole("heading", { name: "Maitum Central ES" })).not.toBeNull();
    expect(within(panel).getByText("Maitum 2")).not.toBeNull();
    expect(within(panel).getByText("345")).not.toBeNull();
    expect(within(panel).getByRole("link", { name: "Open Maitum Central ES as School Head" })).not.toBeNull();
  });
});
