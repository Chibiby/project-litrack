import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

type PanelProps = {
  schoolId: string;
  kindParam: string;
  kindHref: (k: string) => string;
  board?: { basePath: string };
};
const panel = vi.fn((props: PanelProps) => (
  <div data-testid="panel" data-school={props.schoolId} data-href={props.kindHref("teachers")} data-board={props.board?.basePath} />
));

vi.mock("@/components/transfers/transfer-panel", () => ({
  TransferPanel: (props: PanelProps) => panel(props),
}));

const { SchoolTransfersSection } = await import("@/components/transfers/school-transfers-section");

const schools = [
  { id: "s1", name: "Alpha Elementary" },
  { id: "s2", name: "Bravo Elementary" },
];

describe("SchoolTransfersSection", () => {
  afterEach(cleanup);

  // Owner request 2026-11-27: no pick-a-school step; the sender is picked in the list toolbar.
  it("opens straight on the first school, in the board layout", () => {
    render(
      <SchoolTransfersSection schools={schools} schoolParam="" kindParam={undefined} basePath="/admin/management/transfers" />
    );
    expect(screen.getByTestId("panel").dataset.school).toBe("s1");
    expect(screen.getByTestId("panel").dataset.board).toBe("/admin/management/transfers");
    expect(screen.queryByText("Show transfers")).toBeNull();
  });

  it("opens the chosen school's workspace, tabs linking back to the same page", () => {
    render(
      <SchoolTransfersSection schools={schools} schoolParam="s2" kindParam="learners" basePath="/admin/management/transfers" />
    );
    const node = screen.getByTestId("panel");
    expect(node.dataset.school).toBe("s2");
    expect(node.dataset.href).toBe("/admin/management/transfers?school=s2&kind=teachers");
  });

  it("never loads a school outside the list, even when the URL names it", () => {
    panel.mockClear();
    render(
      <SchoolTransfersSection schools={schools} schoolParam="other-school" kindParam={undefined} basePath="/district/transfers" />
    );
    expect(panel).toHaveBeenCalledTimes(1);
    expect(panel.mock.calls[0][0].schoolId).toBe("s1");
  });

  it("says so when the admin has no active school", () => {
    panel.mockClear();
    render(<SchoolTransfersSection schools={[]} schoolParam="" kindParam={undefined} basePath="/district/transfers" />);
    expect(panel).not.toHaveBeenCalled();
    expect(screen.getByText("There is no active school to transfer from yet.")).toBeTruthy();
  });
});
