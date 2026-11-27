import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TransferRow } from "@/lib/transfers/queries";

/**
 * Admin Transfers history panel (owner request 2026-11-27): one timeline entry
 * per request and state, newest first, with Accept / Decline on what waits
 * for this school and Cancel on what it sent.
 */

vi.mock("@/lib/actions/school-transfer", () => ({}));

const { groupHistory, TransferHistoryPanel } = await import("@/components/transfers/transfer-history-panel");

afterEach(() => cleanup());

const row = (over: Partial<TransferRow>): TransferRow => ({
  id: "r",
  batchId: "b",
  personName: "Ana Cruz",
  detail: "Grade 4 · A",
  otherSchoolName: "Malungon ES",
  status: "PENDING",
  reason: null,
  decisionNote: null,
  createdAt: "2026-11-20T02:00:00.000Z",
  expiresAt: "2026-12-20T02:00:00.000Z",
  requestedByName: null,
  direction: "outgoing",
  ...over,
});

describe("groupHistory", () => {
  it("groups one request's people, marks run-out history as expired, and sorts newest first", () => {
    const entries = groupHistory([
      { source: "incoming", row: row({ id: "i1", batchId: "in", direction: "incoming", createdAt: "2026-11-26T01:00:00.000Z" }) },
      { source: "incoming", row: row({ id: "i2", batchId: "in", direction: "incoming", personName: "Ben Lim", createdAt: "2026-11-26T01:00:00.000Z" }) },
      { source: "history", row: row({ id: "h1", batchId: "old", status: "PENDING", createdAt: "2026-10-01T01:00:00.000Z" }) },
      { source: "history", row: row({ id: "h2", batchId: "done", status: "ACCEPTED", createdAt: "2026-11-24T01:00:00.000Z" }) },
    ]);
    expect(entries.map((e) => [e.ids, e.live, e.status])).toEqual([
      [["i1", "i2"], true, "PENDING"],
      [["h2"], false, "ACCEPTED"],
      [["h1"], false, "EXPIRED"],
    ]);
  });
});

describe("TransferHistoryPanel", () => {
  it("shows from → to and offers the right answer for each waiting entry", () => {
    const onAccept = vi.fn();
    const onCancel = vi.fn();
    const entries = groupHistory([
      { source: "incoming", row: row({ id: "i1", batchId: "in", direction: "incoming", otherSchoolName: "Arcal ES" }) },
      { source: "outgoing", row: row({ id: "o1", batchId: "out", personName: "Cara Diaz", createdAt: "2026-11-19T01:00:00.000Z" }) },
    ]);
    render(
      <TransferHistoryPanel
        entries={entries}
        schoolName="Aspang ES"
        kind="LEARNER"
        onAccept={onAccept}
        onDecline={vi.fn()}
        onCancel={onCancel}
      />
    );
    const panel = screen.getByRole("complementary", { name: "Transfer history" });
    expect(within(panel).getByText("1 to answer")).not.toBeNull();
    const [incoming, outgoing] = within(panel).getAllByRole("listitem");
    expect(within(incoming).getByText("Waiting for your answer")).not.toBeNull();
    expect(incoming.textContent).toContain("Arcal ES");
    expect(incoming.textContent).toContain("Aspang ES");
    fireEvent.click(within(incoming).getByRole("button", { name: "Accept" }));
    expect(onAccept).toHaveBeenCalledWith(["i1"]);
    fireEvent.click(within(outgoing).getByRole("button", { name: "Cancel transfer" }));
    expect(onCancel).toHaveBeenCalledWith(["o1"]);
  });

  it("says so when there is nothing in the last 90 days", () => {
    render(
      <TransferHistoryPanel entries={[]} schoolName="Aspang ES" kind="LEARNER" onAccept={vi.fn()} onDecline={vi.fn()} onCancel={vi.fn()} />
    );
    expect(screen.getByText("No transfers yet")).not.toBeNull();
  });
});
