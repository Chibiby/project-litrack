# 5-second undo window — implementation plan

> Executed inline (owner said "build it"). Spec: `docs/superpowers/specs/2026-12-01-undo-window-design.md`.

**Goal:** Everyday actions commit 5 seconds after the click, with an Undo toast; permanent deletes keep their dialog, then get the same window.

**Architecture:** sonner's own toast timer is the clock. `onAutoClose` and `onDismiss` commit; the Undo action cancels. sonner already pauses on hover and while the page is hidden. A module-level pending count adds a `beforeunload` warning. `ConfirmAction` gains an `undo` prop and keeps its failure handling for the deferred run.

## Global constraints

- Window: 5000 ms. Nothing reaches the server before it ends.
- Toast copy: "<Verb>ing <name>…" + Undo; after Undo: "Kept <name>" style text the caller gives (`undone`).
- In-app navigation does not cancel: the Toaster lives in the root layout, so the toast and its timer survive and commit. (Ruling: the spec said "runs at once"; keeping the Undo alive across navigation still commits and is kinder. Cost if wrong: a 5 s later commit after navigating.)
- Closing the tab with a pending action shows the browser's leave warning.
- Respect `prefers-reduced-motion`: no shrinking bar, text only.

## Task 1: `src/lib/ui/undo-toast.tsx`

- `export const UNDO_WINDOW_MS = 5000`
- `export function scheduleUndoable(opts: { message: string; undone?: string; commit: () => unknown; onUndo?: () => void }): void`
- Commit runs at most once. While any are pending, a `beforeunload` listener calls `preventDefault()`.
- Toast body: message + a 5 s bar (`animate-undo-countdown`), paused while the toast is expanded/hovered.
- Tests `tests/unit/ui/undo-toast.test.tsx` (sonner mocked to capture options): auto-close commits once; dismiss commits; Undo cancels and calls onUndo and toasts `undone`; commit-once when both fire; beforeunload is blocked only while pending.

## Task 2: `ConfirmAction` undo mode

- Prop `undo?: { message: string; undone?: string; confirmFirst?: boolean }`.
- No `confirmFirst`: the trigger click schedules directly (no dialog); controlled `open=true` schedules and closes. With `confirmFirst`: dialog, then schedule on confirm.
- While scheduled or running, the trigger is disabled (`aria-disabled`, `disabled`).
- The deferred run reuses today's failure path (`toastFailure`, `failureForRejection`).
- Tests in `tests/components/confirm-action-undo.test.tsx`.

## Task 3: call sites (spec's "Undo" and "dialog + Undo" lists)

Add `undo={...}` to each; update the component tests those sites break by mocking `@/lib/ui/undo-toast` to commit at once, or asserting the schedule.

## Review focus

- Two rapid clicks on one trigger schedule once (trigger disabled).
- The component unmounts during the window (Preview closed): the commit still runs.
- Commit fails: error toast, nothing claims success.
- Undo after the server call started: not possible — the Undo button is gone once the toast closes.
- Keyboard: Undo reachable and announced.
