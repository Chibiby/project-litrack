"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ReleaseWelcome } from "@/components/release-welcome";
import { acknowledgeRelease } from "@/lib/actions/release";
import { callAction } from "@/lib/ui/call-action";
import { isPostLoginLoadingCover } from "@/lib/post-login-flag";
import { useStartupHold } from "@/components/ui/use-startup-hold";
import {
  APP_VERSION,
  latestRelease,
  unseenReleases,
  visibleFixes,
  visibleGuide,
  visibleHighlights,
  welcomeRelease,
  type ReleaseAudience,
} from "@/lib/releases";

/** How often to re-check whether the login splash still covers the screen. */
const COVER_POLL_MS = 250;
/**
 * Stop waiting for the splash regardless. Its own hard cap is 8s; if the cover
 * never lifts, a late modal still beats none. Same numbers as the ARAL alerts.
 */
const COVER_WAIT_CAP_MS = 10_000;

/**
 * "Explore Later" with "Don't show this again" unticked hides the welcome for
 * this browser tab's session only. Without it the layout, which re-renders on
 * every navigation with the same unacknowledged stamp, would reopen it on the
 * next click. Browser storage can be unavailable; then it simply shows again.
 */
const snoozeKey = (version: string) => `litrack:welcome-later:${version}`;

function isSnoozed(version: string): boolean {
  try {
    return window.sessionStorage.getItem(snoozeKey(version)) === "1";
  } catch {
    return false;
  }
}

/**
 * Set once the stamp is saved, for the rest of this tab's session. The router
 * keeps prefetched pages (`staleTimes`) whose layout still carries the old,
 * unacknowledged stamp, so without this a navigation right after "Got it" can
 * reopen the dialog until those cached pages expire.
 */
const ackKey = (version: string) => `litrack:release-acked:${version}`;

function isAcknowledgedHere(): boolean {
  try {
    return window.sessionStorage.getItem(ackKey(APP_VERSION)) === "1";
  } catch {
    return false;
  }
}

function markAcknowledgedHere(): void {
  try {
    window.sessionStorage.setItem(ackKey(APP_VERSION), "1");
  } catch {
    // Blocked storage: the router refresh after saving still clears stale pages.
  }
}

function forgetAcknowledgedHere(): void {
  try {
    window.sessionStorage.removeItem(ackKey(APP_VERSION));
  } catch {
    // Blocked storage: nothing was stored to forget.
  }
}

function snooze(version: string): void {
  try {
    window.sessionStorage.setItem(snoozeKey(version), "1");
  } catch {
    // Private mode or blocked storage: the welcome returns on the next page.
  }
}

/**
 * "LITRACK System updated to vX.Y.Z", shown once per release per user, listing
 * every version they have not seen yet (`unseenReleases`) with its changes.
 * The bell keeps the history afterwards; this dialog is read once.
 *
 * Takes `lastSeenVersion` as a prop rather than reading it: the layout already
 * holds the user row, and a second round trip on every entry to re-answer a
 * question the server just answered would be waste on the common path — where
 * the answer is "nothing to show".
 *
 * Whether to open is a string equality test, not a `compareVersions` call.
 * Anything other than the exact current version means "has not acknowledged
 * THIS release", which is true both for someone older and for someone who was
 * served a newer build that was then rolled back.
 *
 * Waits out the post-login splash before opening, via the same shared flag the
 * ARAL alerts use: the splash owns the screen at z-9999, and a dialog opened
 * beneath it would trap focus behind a cover nobody can see past.
 *
 * Every way of closing it is the acknowledgement — "Got it", ✕, Escape, the
 * overlay — following the ARAL alerts dialog. There is no way to see the notes
 * and still be shown them again. It closes at once and saves the stamp in the
 * background; a failed save shows a toast and the notes return on the next page.
 */
export function ReleaseNotesModal({
  lastSeenVersion,
  role,
}: {
  lastSeenVersion: string | null;
  /**
   * The reader's role, so a note written for one role never reaches another —
   * see `visibleFixes`. A release whose every note is restricted away from this
   * reader is skipped, and a modal with nothing left to say does not open.
   */
  role: ReleaseAudience | null;
}) {
  const release = latestRelease();
  // A landmark release (LitRack v2) replaces the plain list with its welcome,
  // once per account — including accounts created after later patches.
  const landmark = welcomeRelease(lastSeenVersion);
  const releases = unseenReleases(lastSeenVersion)
    .map((r) => ({ release: r, fixes: visibleFixes(r, role) }))
    .filter((r) => r.fixes.length > 0);
  const unseen = landmark !== null || releases.length > 0;
  // A string, so a re-render that rebuilds the release object does not reopen it.
  const landmarkVersion = landmark?.version ?? null;

  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [dontShowAgain, setDontShowAgain] = useState(true);
  // The dashboard intro waits until these notes are closed.
  const startupHold = useStartupHold(unseen, COVER_WAIT_CAP_MS + 1000);

  useEffect(() => {
    if (!unseen) return;
    let cancelled = false;
    let pollId: ReturnType<typeof setTimeout> | undefined;
    // eslint-disable-next-line react-hooks/purity -- polls an external DOM/global loading flag with a real wall-clock timeout; the deadline must be "now" at the moment this effect starts polling, not a value frozen at an earlier render
    const deadline = Date.now() + COVER_WAIT_CAP_MS;

    if (isAcknowledgedHere() || (landmarkVersion && isSnoozed(landmarkVersion))) {
      startupHold.current?.release();
      return;
    }

    const whenUncovered = () => {
      if (cancelled) return;
      if (isPostLoginLoadingCover() && Date.now() < deadline) {
        pollId = setTimeout(whenUncovered, COVER_POLL_MS);
        return;
      }
      startupHold.current?.showing();
      setOpen(true);
    };

    whenUncovered();
    return () => {
      cancelled = true;
      if (pollId) clearTimeout(pollId);
    };
  }, [unseen, landmarkVersion, startupHold]);

  if (!unseen) return null;

  // Optimistic (owner decision 2026-11-26): the dialog closes at once and the
  // stamp saves in the background. If the save fails, the tab forgets it was
  // acknowledged, so the notes show again on the next page instead of being
  // lost, and a toast says why.
  const acknowledge = () => {
    markAcknowledgedHere();
    setOpen(false);
    startupHold.current?.release();
    void callAction(() => acknowledgeRelease()).then((res) => {
      if (!res.ok) {
        forgetAcknowledgedHere();
        toast.error(res.error);
        return;
      }
      // Drop cached pages that still carry the old stamp.
      router.refresh();
    });
  };

  if (landmark?.welcome) {
    const welcome = landmark.welcome;
    // ✕, Escape, the overlay, "Explore Later" and "View Changelog" all land
    // here. Ticked: the account has seen it. Unticked: later, this session.
    const dismiss = () => {
      if (dontShowAgain) {
        acknowledge();
        return;
      }
      snooze(landmark.version);
      setOpen(false);
      startupHold.current?.release();
    };
    return (
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next) dismiss();
        }}
      >
        <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-5xl [&>button:last-child]:z-10 [&>button:last-child]:rounded-full [&>button:last-child]:bg-card [&>button:last-child]:opacity-100 [&>button:last-child]:shadow-md">
          <ReleaseWelcome
            version={landmark.version}
            headline={welcome.headline}
            intro={welcome.intro}
            highlightsTitle={welcome.highlightsTitle}
            highlightsSubtitle={welcome.highlightsSubtitle}
            highlights={visibleHighlights(welcome, role)}
            guide={visibleGuide(welcome, role)}
            dontShowAgain={dontShowAgain}
            onDontShowAgainChange={setDontShowAgain}
            error={null}
            saving={false}
            onDismiss={dismiss}
            onComplete={acknowledge}
          />
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) acknowledge();
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>LITRACK System updated to v{APP_VERSION}</DialogTitle>
          <DialogDescription>
            {release.title} · {release.date}
          </DialogDescription>
        </DialogHeader>

        {/* One section per unseen version. Several can ship between two
            sign-ins, so the list scrolls rather than growing past the screen. */}
        <div className="max-h-[60vh] space-y-5 overflow-y-auto pr-1">
          {releases.map(({ release: r, fixes }) => (
            <section key={r.version} aria-label={`Version ${r.version}`}>
              <p className="text-sm font-medium text-foreground">
                v{r.version}
                <span className="font-normal text-muted-foreground">
                  {" "}
                  · {r.date} · {r.title}
                </span>
              </p>
              <ul className="mt-2 space-y-2 text-sm text-muted-foreground">
                {fixes.map((fix) => (
                  <li key={fix} className="flex gap-2">
                    <span aria-hidden="true" className="text-primary">
                      &bull;
                    </span>
                    <span>{fix}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <DialogFooter>
          {/* 44px below `sm` comes from the Button primitive (3b62b17). */}
          <Button onClick={acknowledge}>
            Got it
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
