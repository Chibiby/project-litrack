import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/admin/management/teachers",
  useSearchParams: () => new URLSearchParams(),
}));

const { PageNav } = await import("@/components/ui/pagination");

afterEach(cleanup);

/**
 * The "…" in a pager opens a box to type an exact page and go there
 * (owner decision 2026-11-27).
 */
describe("PageNav — go to a page", () => {
  function open(onPageChange = vi.fn()) {
    render(<PageNav page={1} totalPages={293} label="teachers pages" onPageChange={onPageChange} compact />);
    fireEvent.click(screen.getAllByRole("button", { name: "Go to a page" })[0]);
    return { onPageChange, input: screen.getByLabelText("Go to page") };
  }

  it("goes to the page typed", () => {
    const { onPageChange, input } = open();
    fireEvent.change(input, { target: { value: "120" } });
    fireEvent.click(screen.getByRole("button", { name: "Go" }));
    expect(onPageChange).toHaveBeenCalledWith(120);
  });

  it("refuses a page past the end and says which pages exist", () => {
    const { onPageChange, input } = open();
    fireEvent.change(input, { target: { value: "500" } });
    expect((screen.getByRole("button", { name: "Go" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("Enter a page from 1 to 293.")).not.toBeNull();
    fireEvent.submit(input.closest("form")!);
    expect(onPageChange).not.toHaveBeenCalled();
  });
});
