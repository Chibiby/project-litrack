import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { ListTable } from "@/components/admin/management/list-toolbar";
import { TableBody, TableCell, TableRow } from "@/components/ui/table";
import { resetListViewPrefs, setListDensity } from "@/lib/ui/list-view-prefs";

afterEach(() => {
  cleanup();
  act(() => resetListViewPrefs());
});

function renderTable(list?: string) {
  render(
    <ListTable list={list}>
      <TableBody>
        <TableRow>
          <TableCell>Row</TableCell>
        </TableRow>
      </TableBody>
    </ListTable>,
  );
  return () => document.querySelector("table")!.getAttribute("data-density");
}

/** The list's table follows the Row spacing picked in its toolbar. */
describe("ListTable", () => {
  it("starts at the default spacing", () => {
    expect(renderTable("teachers")()).toBe("default");
  });

  it("follows its own list's spacing and ignores other lists'", () => {
    const density = renderTable("teachers");
    act(() => setListDensity("learners", "compact"));
    expect(density()).toBe("default");
    act(() => setListDensity("teachers", "comfortable"));
    expect(density()).toBe("comfortable");
  });

  it("stays at the default without a list", () => {
    const density = renderTable();
    act(() => setListDensity("teachers", "compact"));
    expect(density()).toBe("default");
  });
});
