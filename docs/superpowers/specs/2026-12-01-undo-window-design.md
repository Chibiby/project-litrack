# 5-second undo window — design

Date: 2026-12-01 · Status: draft, waiting for owner approval

## Intent

Replace "Are you sure?" dialogs with a 5-second Undo for the actions people
take often and can regret, as Gmail does with Undo Send. People click through
confirm dialogs without reading them. An Undo after the click catches real
mistakes and costs nothing when the click was right.

## Owner decisions (2026-12-01)

- The Undo toast **replaces** the confirm dialog for everyday actions. The
  dialog stays only for irreversible, high-stakes actions.
- **Deferred commit:** nothing reaches the server until the 5 seconds end.
  Undo cancels the timer, so even a "permanent" action is truly undone.
- Leaving the page during the window **commits** the action. In-app
  navigation runs it at once. Closing the tab shows the browser's "Leave
  site?" warning, because a closed tab cannot finish the call.

## Approaches considered

1. **Deferred commit in the shared `ConfirmAction` (chosen).** 32 call sites
   already go through `src/components/confirm-action.tsx`. Add an
   `undo` mode there: the click starts a 5-second timer and a toast, and
   `onConfirm` runs when the timer ends. One place, same API for callers.
2. Commit at once, then call an inverse server action on Undo. Needs a
   matching "restore" action for every mutation, and the change is visible
   to other users for 5 seconds. Rejected: much more server code, and some
   actions (photo delete, permanent delete) have no inverse.
3. Soft-delete everything plus a trash page. Larger schema work, and a
   different feature. Rejected for this task.

## Behaviour

- Click the action: the trigger's row shows a pending state at once
  (greyed, "Removing…"). A toast says what will happen, with the record's
  name, an **Undo** button and a 5-second progress bar.
- **Undo** (button or the toast's keyboard focus + Enter): timer cancelled,
  row restored, toast "Kept Jose Reyes".
- Timer ends: `onConfirm` runs. Success: the existing success path. Failure:
  the existing `toastFailure`, and the row returns to normal.
- Several pending actions at once: one toast each, each with its own timer.
  A bulk action is one toast for the whole batch.
- Hover or focus on the toast pauses its timer, so a person reading it is
  not rushed (WCAG 2.2.1 Timing Adjustable).
- The toast is announced politely to screen readers; Undo is a real button.

## Which actions

**Undo, no dialog:** remove from ARAL (both places), deactivate and
reactivate teacher, remove teacher, approve and decline teacher, archive term
subject (admin and School Head), reset term subjects to default, remove and
retract announcements, deactivate grade level, remove section, remove school,
activate/deactivate school, revoke revision grant, restore account / learner /
school, delete profile photo (all three places).

**Keep the dialog, then the 5-second Undo:** permanent deletes of records —
learner, teacher, school year, declined request.

**Unchanged (dialog only, no Undo):** Sign in as, issue new password / reset
to School ID / reset School Head password (the result shows a credential at
once), leave profiling (navigation).

## Out of scope (offer later)

Destructive actions that do not use `ConfirmAction` yet: remove-learner
dialog, learner purge, transfer cancel, chat message delete, database
console. Each needs its own look.

## Left to the builder

Toast styling (reuse the existing sonner setup and tokens), the exact pending
row look per list, the flush-on-unmount mechanics.
