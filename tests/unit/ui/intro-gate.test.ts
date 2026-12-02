import { describe, expect, it, vi } from "vitest";
import { createIntroGate, type IntroGateTimers } from "@/lib/ui/intro-gate";
import { createIntroCard } from "@/components/ui/intro-card-context";

/** Timers driven by hand, so a hold's decide cap can be fired on demand. */
function manualTimers() {
  const pending = new Map<number, () => void>();
  let next = 1;
  const timers: IntroGateTimers = {
    set(run) {
      const id = next++;
      pending.set(id, run);
      return id;
    },
    clear(id) {
      pending.delete(id as number);
    },
  };
  return {
    timers,
    fireAll() {
      const due = [...pending.values()];
      pending.clear();
      for (const run of due) run();
    },
    count: () => pending.size,
  };
}

describe("createIntroGate", () => {
  it("runs at once when no dialog holds the page", () => {
    const gate = createIntroGate(manualTimers().timers);
    const run = vi.fn();
    gate.whenClear(run);
    expect(run).toHaveBeenCalledTimes(1);
    expect(gate.isClear()).toBe(true);
  });

  it("waits for every hold to be released, then runs once", () => {
    const gate = createIntroGate(manualTimers().timers);
    const notes = gate.hold();
    const attention = gate.hold();
    const run = vi.fn();
    gate.whenClear(run);
    notes.release();
    expect(run).not.toHaveBeenCalled();
    attention.release();
    expect(run).toHaveBeenCalledTimes(1);
    // A second release of the same hold changes nothing.
    attention.release();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("does not run a cancelled waiter", () => {
    const gate = createIntroGate(manualTimers().timers);
    const hold = gate.hold();
    const run = vi.fn();
    const cancel = gate.whenClear(run);
    cancel();
    hold.release();
    expect(run).not.toHaveBeenCalled();
  });

  it("lets an undecided dialog go after its cap, so the page cannot freeze", () => {
    const clock = manualTimers();
    const gate = createIntroGate(clock.timers);
    gate.hold(1000);
    const run = vi.fn();
    gate.whenClear(run);
    clock.fireAll();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("holds an open dialog until it is closed, however long it takes", () => {
    const clock = manualTimers();
    const gate = createIntroGate(clock.timers);
    const hold = gate.hold(1000);
    hold.showing();
    expect(clock.count()).toBe(0);
    const run = vi.fn();
    gate.whenClear(run);
    clock.fireAll();
    expect(run).not.toHaveBeenCalled();
    hold.release();
    expect(run).toHaveBeenCalledTimes(1);
  });
});

describe("createIntroCard", () => {
  it("holds its figures until the card has faded in", () => {
    const card = createIntroCard(true);
    const count = vi.fn();
    card.whenShown(count);
    expect(card.isShown()).toBe(false);
    expect(count).not.toHaveBeenCalled();
    card.show();
    expect(card.isShown()).toBe(true);
    expect(count).toHaveBeenCalledTimes(1);
    expect(count).toHaveBeenCalledWith(true);
    card.show();
    expect(count).toHaveBeenCalledTimes(1);
  });

  it("tells its figures to skip the count when the card skipped its fade", () => {
    const card = createIntroCard(true);
    const count = vi.fn();
    card.whenShown(count);
    card.show(false);
    expect(count).toHaveBeenCalledWith(false);
  });

  it("is shown from the start when it plays no intro", () => {
    const card = createIntroCard(false);
    expect(card.isShown()).toBe(true);
    const count = vi.fn();
    card.whenShown(count);
    expect(count).toHaveBeenCalledTimes(1);
  });

  it("drops a cancelled figure", () => {
    const card = createIntroCard(true);
    const count = vi.fn();
    const cancel = card.whenShown(count);
    cancel();
    card.show();
    expect(count).not.toHaveBeenCalled();
  });
});
