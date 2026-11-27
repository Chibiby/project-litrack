import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { School } from "lucide-react";
import { CompactPageHeader } from "@/components/shell/page-hero";

afterEach(cleanup);

describe("CompactPageHeader", () => {
  // Owner decision 2026-11-27: no label above the title, no extra line, no button in the header.
  it("renders only the H1 and the description, with actions in a row below", () => {
    render(
      <CompactPageHeader
        eyebrow="Your schools"
        eyebrowIcon={School}
        title="Schools"
        subtitle="Open a school to edit its details."
        meta="Maitum 2 · 17 schools"
        topRight={<button type="button">Add school</button>}
      />
    );
    expect(screen.queryByText("Your schools")).toBeNull();
    expect(screen.queryByText(/Maitum 2/)).toBeNull();
    const heading = screen.getByRole("heading", { level: 1, name: "Schools" });
    expect(screen.getByText("Open a school to edit its details.")).toBeTruthy();
    const button = screen.getByRole("button", { name: "Add school" });
    expect(heading.closest("section")?.contains(button)).toBe(false);
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("omits the eyebrow line when none is given", () => {
    render(<CompactPageHeader title="Settings" subtitle="Update your name and photo." />);
    expect(screen.getByRole("heading", { level: 1, name: "Settings" })).toBeTruthy();
    expect(screen.queryByRole("img")).toBeNull();
  });
});
