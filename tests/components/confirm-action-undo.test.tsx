import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { UndoableOptions } from "@/lib/ui/undo-toast";

const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const scheduled = vi.hoisted(() => [] as UndoableOptions[]);
vi.mock("@/lib/ui/undo-toast", () => ({
  scheduleUndoable: (opts: UndoableOptions) => {
    scheduled.push(opts);
  },
}));

import { ConfirmAction } from "@/components/confirm-action";

beforeEach(() => {
  scheduled.length = 0;
  vi.clearAllMocks();
  Object.defineProperty(window.navigator, "onLine", { value: true, configurable: true });
});
afterEach(cleanup);

const trigger = () => screen.getByRole("button", { name: "Remove" }) as HTMLButtonElement;

describe("ConfirmAction undo mode (owner 2026-12-01)", () => {
  it("schedules on the first click, with no dialog, and runs nothing yet", () => {
    const onConfirm = vi.fn();
    render(
      <ConfirmAction
        title="Remove teacher?"
        description="…"
        undo={{ message: "Removing Jose Reyes…", undone: "Jose Reyes was kept" }}
        trigger={<button type="button">Remove</button>}
        onConfirm={onConfirm}
      />
    );
    fireEvent.click(trigger());

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(scheduled).toHaveLength(1);
    expect(scheduled[0].message).toBe("Removing Jose Reyes…");
    expect(scheduled[0].undone).toBe("Jose Reyes was kept");
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("disables the trigger while waiting, so a second click schedules nothing", () => {
    render(
      <ConfirmAction
        title="Remove?"
        description="…"
        undo={{ message: "Removing…" }}
        trigger={<button type="button">Remove</button>}
        onConfirm={vi.fn()}
      />
    );
    fireEvent.click(trigger());
    fireEvent.click(trigger());
    expect(scheduled).toHaveLength(1);
    expect(trigger().disabled).toBe(true);
  });

  it("runs onConfirm when the window ends, then re-enables the trigger", async () => {
    const onConfirm = vi.fn(async () => {});
    render(
      <ConfirmAction
        title="Remove?"
        description="…"
        undo={{ message: "Removing…" }}
        trigger={<button type="button">Remove</button>}
        onConfirm={onConfirm}
      />
    );
    fireEvent.click(trigger());
    await act(async () => {
      await scheduled[0].commit();
    });
    expect(onConfirm).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(trigger().disabled).toBe(false));
  });

  it("Undo re-enables the trigger and never runs onConfirm", () => {
    const onConfirm = vi.fn();
    render(
      <ConfirmAction
        title="Remove?"
        description="…"
        undo={{ message: "Removing…" }}
        trigger={<button type="button">Remove</button>}
        onConfirm={onConfirm}
      />
    );
    fireEvent.click(trigger());
    act(() => scheduled[0].onUndo?.());
    expect(trigger().disabled).toBe(false);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("toasts a failed deferred run", async () => {
    render(
      <ConfirmAction
        title="Remove?"
        description="…"
        undo={{ message: "Removing…" }}
        trigger={<button type="button">Remove</button>}
        onConfirm={async () => ({ ok: false as const, code: "INTERNAL_ERROR" as const, error: "Could not remove." })}
      />
    );
    fireEvent.click(trigger());
    await act(async () => {
      await scheduled[0].commit();
    });
    expect(toast.error).toHaveBeenCalledWith("Could not remove.", undefined);
  });

  it("confirmFirst keeps the dialog, then schedules on confirm", () => {
    const onConfirm = vi.fn();
    render(
      <ConfirmAction
        title="Delete Ana permanently?"
        description="…"
        confirmLabel="Delete"
        undo={{ message: "Deleting Ana…", confirmFirst: true }}
        trigger={<button type="button">Remove</button>}
        onConfirm={onConfirm}
      />
    );
    fireEvent.click(trigger());
    expect(scheduled).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(scheduled).toHaveLength(1);
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("controlled open schedules at once and reports the dialog closed", () => {
    const onOpenChange = vi.fn();
    render(
      <ConfirmAction
        open
        onOpenChange={onOpenChange}
        title="Remove this section?"
        description="…"
        undo={{ message: "Removing Rosal…" }}
        onConfirm={vi.fn()}
      />
    );
    expect(scheduled).toHaveLength(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
});
