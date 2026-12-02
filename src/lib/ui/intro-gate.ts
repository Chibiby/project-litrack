/**
 * The start-up gate for the dashboard intro (owner 2026-12-02): nothing on the
 * page plays in (greeting, cards, counts, charts, list reveals) while a
 * start-up dialog is up or still deciding whether to open — the release
 * notes, the School Head's "Needs your attention", the teacher alerts. Each of
 * those takes a hold when it mounts and releases it once it closes or decides
 * not to open. With no holds the intro starts at once.
 *
 * A hold still deciding ends by itself after `decideMs`, so a dialog that
 * never makes up its mind cannot freeze the page. Once its dialog is on screen
 * (`showing`), the hold lasts until it is released.
 */

export type IntroGateHold = {
  /** The dialog is open: hold until `release`, with no time limit. */
  showing(): void;
  /** The dialog closed, or will not open. Safe to call more than once. */
  release(): void;
};

export type IntroGateTimers = {
  set(run: () => void, ms: number): unknown;
  clear(id: unknown): void;
};

const defaultTimers: IntroGateTimers = {
  set: (run, ms) => setTimeout(run, ms),
  clear: (id) => clearTimeout(id as ReturnType<typeof setTimeout>),
};

/** Longest a dialog may stay undecided before the intro goes ahead without it. */
export const INTRO_GATE_DECIDE_MS = 15_000;

export function createIntroGate(timers: IntroGateTimers = defaultTimers) {
  const holds = new Set<object>();
  let waiters: { run: () => void }[] = [];

  const flush = () => {
    if (holds.size > 0) return;
    const due = waiters;
    waiters = [];
    for (const w of due) w.run();
  };

  return {
    isClear(): boolean {
      return holds.size === 0;
    },

    hold(decideMs = INTRO_GATE_DECIDE_MS): IntroGateHold {
      const token = {};
      holds.add(token);
      let timer: unknown = timers.set(() => release(), decideMs);
      function release() {
        if (timer !== null) timers.clear(timer);
        timer = null;
        if (holds.delete(token)) flush();
      }
      return {
        showing() {
          if (timer !== null) timers.clear(timer);
          timer = null;
        },
        release,
      };
    },

    /** Runs `run` once no hold is left (at once when there is none). Returns a cancel. */
    whenClear(run: () => void): () => void {
      if (holds.size === 0) {
        run();
        return () => undefined;
      }
      const waiter = { run };
      waiters.push(waiter);
      return () => {
        waiters = waiters.filter((w) => w !== waiter);
      };
    },
  };
}

export type IntroGate = ReturnType<typeof createIntroGate>;

/** The page's one gate, shared by every start-up dialog and every intro. */
export const startupIntroGate: IntroGate = createIntroGate();
