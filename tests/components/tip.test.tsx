import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Tip } from "@/components/ui/tip";

afterEach(cleanup);

function renderTip(expanded = false) {
  render(
    <TooltipProvider delayDuration={0}>
      <Tip label="Row spacing">
        <button type="button" aria-expanded={expanded}>
          Spacing
        </button>
      </Tip>
    </TooltipProvider>,
  );
  return screen.getByText("Spacing");
}

/**
 * A button-group tooltip must not flash over the menu its button opens
 * (owner report 2026-11-27: rapid clicks looked buggy).
 */
describe("Tip", () => {
  it("shows on keyboard focus", async () => {
    const button = renderTip();
    await act(async () => {
      fireEvent.focus(button);
    });
    expect(screen.queryAllByText("Row spacing").length).toBeGreaterThan(0);
  });

  it("stays hidden after a press, even when focus comes back", async () => {
    const button = renderTip();
    await act(async () => {
      fireEvent.pointerDown(button);
      fireEvent.blur(button);
      fireEvent.focus(button);
    });
    expect(screen.queryAllByText("Row spacing")).toHaveLength(0);
  });

  it("stays hidden while its menu is open", async () => {
    const button = renderTip(true);
    await act(async () => {
      fireEvent.focus(button);
    });
    expect(screen.queryAllByText("Row spacing")).toHaveLength(0);
  });
});
