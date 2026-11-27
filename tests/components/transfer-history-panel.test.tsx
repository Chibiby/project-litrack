import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ScopeTransferRow } from "@/lib/transfers/queries";

/**
 * Admin Transfers history panel (owner request 2026-11-27): every transfer in
 * the admin's scope, one entry per request and state, newest first. Waiting
 * entries of the school and kind open in the list get Accept / Decline or
 * Cancel; any other waiting entry gets Open, which switches the list to the
 * school that has to answer.
 */

vi.mock("@/lib/actions/school-transfer", () => ({}));

const { groupHistory, TransferHistoryPanel } = await import("@/components/transfers/transfer-history-panel");

afterEach(() => cleanup());

const row = (over: Partial<ScopeTransferRow>): ScopeTransferRow => ({
  id: "r",
  batchId: "b",
  kind: "LEARNER",
  personName: "Ana Cruz",
  fromSchoolId: "aspang",
  fromSchoolName: "Aspang ES",
  toSchoolId: "arcal",
  toSchoolName: "Arcal ES",
  status: "PENDING",
  createdAt: "2026-11-20T02:00:00.000Z",
  ...over,
});

const handlers = () => ({ onAccept: vi.fn(), onDecline: vi.fn(), onCancel: vi.fn(), onOpen: vi.fn() });

describe("groupHistory", () => {
  it("groups one request's people per state and sorts newest first", () => {
    const entries = groupHistory([
      row({ id: "a1", batchId: "a", createdAt: "2026-11-26T01:00:00.000Z" }),
      row({ id: "a2", batchId: "a", personName: "Ben Lim", createdAt: "2026-11-26T01:00:00.000Z" }),
      row({ id: "e1", batchId: "old", status: "EXPIRED", createdAt: "2026-10-01T01:00:00.000Z" }),
      row({ id: "d1", batchId: "done", status: "ACCEPTED", createdAt: "2026-11-24T01:00:00.000Z" }),
    ]);
    expect(entries.map((e) => [e.ids, e.status])).toEqual([
      [["a1", "a2"], "PENDING"],
      [["d1"], "ACCEPTED"],
      [["e1"], "EXPIRED"],
    ]);
  });
});

describe("TransferHistoryPanel", () => {
  it("answers waiting entries of the open school and kind, and opens the others", () => {
    const h = handlers();
    const entries = groupHistory([
      row({ id: "in", batchId: "in", fromSchoolId: "arcal", fromSchoolName: "Arcal ES", toSchoolId: "aspang", toSchoolName: "Aspang ES", createdAt: "2026-11-22T01:00:00.000Z" }),
      row({ id: "out", batchId: "out", personName: "Cara Diaz", createdAt: "2026-11-21T01:00:00.000Z" }),
      row({ id: "far", batchId: "far", personName: "Dan Uy", fromSchoolId: "x", fromSchoolName: "Banga ES", toSchoolId: "y", toSchoolName: "Tupi ES" }),
      row({ id: "tch", batchId: "tch", kind: "TEACHER", personName: "Eve Go", toSchoolId: "aspang", toSchoolName: "Aspang ES", fromSchoolId: "arcal", createdAt: "2026-11-19T01:00:00.000Z" }),
    ]);
    render(<TransferHistoryPanel entries={entries} schoolId="aspang" kind="LEARNER" {...h} />);
    const panel = screen.getByRole("complementary", { name: "Transfer history" });
    expect(within(panel).getByText("4 waiting")).not.toBeNull();
    const [incoming, outgoing, elsewhere, otherKind] = within(panel).getAllByRole("listitem");

    expect(incoming.textContent).toContain("Arcal ES");
    expect(incoming.textContent).toContain("Aspang ES");
    fireEvent.click(within(incoming).getByRole("button", { name: "Accept" }));
    expect(h.onAccept).toHaveBeenCalledWith(["in"]);

    fireEvent.click(within(outgoing).getByRole("button", { name: "Cancel transfer" }));
    expect(h.onCancel).toHaveBeenCalledWith(["out"]);

    // Another school's transfer: no answer here, only a way to its school.
    expect(within(elsewhere).queryByRole("button", { name: "Accept" })).toBeNull();
    fireEvent.click(within(elsewhere).getByRole("button", { name: "Open Tupi ES to answer" }));
    expect(h.onOpen).toHaveBeenCalledWith("y", "LEARNER");

    // Same school, other kind: the list must switch kind first.
    fireEvent.click(within(otherKind).getByRole("button", { name: "Open Aspang ES to answer" }));
    expect(h.onOpen).toHaveBeenCalledWith("aspang", "TEACHER");
  });

  it("on a School Head's panel, opens the other kind at their own school", () => {
    const h = handlers();
    const entries = groupHistory([
      row({ id: "tch", batchId: "tch", kind: "TEACHER", personName: "Eve Go", fromSchoolId: "aspang", fromSchoolName: "Aspang ES", toSchoolId: "tupi", toSchoolName: "Tupi ES" }),
    ]);
    render(<TransferHistoryPanel entries={entries} schoolId="aspang" kind="LEARNER" ownSchoolOnly {...h} />);
    fireEvent.click(screen.getByRole("button", { name: "Open Teachers to cancel" }));
    expect(h.onOpen).toHaveBeenCalledWith("aspang", "TEACHER");
  });

  it("offers no action on answered transfers", () => {
    render(
      <TransferHistoryPanel entries={groupHistory([row({ status: "ACCEPTED", toSchoolId: "aspang" })])} schoolId="aspang" kind="LEARNER" {...handlers()} />
    );
    const item = screen.getByRole("listitem");
    expect(within(item).getByText("Accepted")).not.toBeNull();
    expect(within(item).queryByRole("button")).toBeNull();
  });

  it("says so when there is nothing in the last 90 days", () => {
    render(<TransferHistoryPanel entries={[]} schoolId="aspang" kind="LEARNER" {...handlers()} />);
    expect(screen.getByText("No transfers yet")).not.toBeNull();
  });
});
