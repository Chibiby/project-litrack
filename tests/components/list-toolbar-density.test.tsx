import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Row spacing is one button (owner decision 2026-11-27): a click switches
 * Default and Compact, and a click while the rows are still gliding is ignored.
 */

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/components/nav/list-navigation", () => ({
  useListNavigate: () => vi.fn(),
  useListPending: () => false,
}));

const { ListToolbarControls } = await import("@/components/admin/management/list-toolbar");
const { getListViewPrefs, resetListViewPrefs } = await import("@/lib/ui/list-view-prefs");
const { TooltipProvider } = await import("@/components/ui/tooltip");

let now = 1_000;

beforeEach(() => {
  resetListViewPrefs();
  now = 1_000;
  vi.spyOn(performance, "now").mockImplementation(() => now);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderToolbar() {
  render(
    <TooltipProvider>
      <ListToolbarControls
        list="admin-school-heads"
        basePath="/admin/management/school-heads"
        columns={[]}
        defaultPageSize={20}
        noun="school heads"
        onExport={vi.fn()}
      />
    </TooltipProvider>
  );
  return screen.getByRole("button", { name: "Compact rows" });
}

describe("Row spacing toggle", () => {
  it("is one button, not a menu, and starts at default", () => {
    const button = renderToolbar();
    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(button.getAttribute("aria-haspopup")).toBeNull();
    expect(getListViewPrefs("admin-school-heads").density).toBeUndefined();
  });

  it("switches to compact on one click and back to default on the next", () => {
    const button = renderToolbar();
    act(() => fireEvent.click(button));
    expect(getListViewPrefs("admin-school-heads").density).toBe("compact");
    expect(button.getAttribute("aria-pressed")).toBe("true");

    now += 400;
    act(() => fireEvent.click(button));
    expect(getListViewPrefs("admin-school-heads").density).toBe("default");
    expect(button.getAttribute("aria-pressed")).toBe("false");
  });

  it("ignores a second click while the rows are still gliding", () => {
    const button = renderToolbar();
    act(() => fireEvent.click(button));
    now += 100;
    act(() => fireEvent.click(button));
    now += 100;
    act(() => fireEvent.click(button));
    expect(getListViewPrefs("admin-school-heads").density).toBe("compact");
  });
});
