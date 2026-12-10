"use client";

import {
  ArrowLeftRight,
  ChevronDown,
  Download,
  Sparkles,
  UserMinus,
  UserRoundCog,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/**
 * The roster's bulk action menu, occupying the slot the comp gives to Filter
 * and Export. Remove, Enroll in ARAL, Change ARAL tutor and Request
 * transfer are wired; the rest
 * are declared but inert on purpose, so the menu shows where those
 * capabilities will land without pretending they work yet. Each inert row is
 * disabled and labelled "Soon" — never a silent no-op the teacher would read
 * as a failure.
 */

/** Actions the menu will grow into. Keep the labels, wire them one at a time. */
const PLANNED = [
  { key: "export", label: "Export selected", icon: Download },
] as const;

export function LearnerBulkActions({
  selectedCount,
  enrollableCount = selectedCount,
  aralCount = 0,
  onArchive,
  onEnrollAral,
  onChangeTutor,
  onRequestTransfer,
  pending = false,
}: {
  selectedCount: number;
  /** Selected learners not in ARAL yet; with none, there is nobody to enroll. */
  enrollableCount?: number;
  /** Selected learners already in ARAL: the ones a tutor change applies to. */
  aralCount?: number;
  onArchive: () => Promise<void> | void;
  /**
   * Opens the ARAL tutor picker for the selection. The menu does not enroll by
   * itself: a learner needs an ARAL tutor before joining the program, and naming one
   * is a choice, not a confirmation.
   */
  onEnrollAral: () => void;
  /** Opens the same picker for the ARAL learners only; omitted, the item is hidden. */
  onChangeTutor?: () => void;
  /** Opens the transfer request dialog for the selection; omitted, the item is hidden. */
  onRequestTransfer?: () => void;
  pending?: boolean;
}) {
  const hasSelection = selectedCount > 0;

  return (
    <div className="flex flex-wrap gap-2">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pending}
            className="w-full sm:w-auto"
          >
            Bulk actions
            {hasSelection ? (
              <span className="ml-1 tabular-nums text-muted-foreground">
                ({selectedCount})
              </span>
            ) : null}
            <ChevronDown className="h-4 w-4" aria-hidden />
          </Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="start" className="w-60">
          <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
            {hasSelection
              ? `${selectedCount} learner${selectedCount === 1 ? "" : "s"} selected`
              : "Select learners to act on"}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />

          <DropdownMenuItem
            disabled={enrollableCount === 0 || pending}
            // The menu closes first; the dialog opens on the next frame, so the
            // two never trap focus or lock the page at the same time.
            onSelect={() => requestAnimationFrame(onEnrollAral)}
          >
            <Sparkles className="h-4 w-4" aria-hidden />
            Enroll in ARAL
          </DropdownMenuItem>

          {onChangeTutor ? (
            <DropdownMenuItem
              disabled={aralCount === 0 || pending}
              onSelect={() => requestAnimationFrame(onChangeTutor)}
            >
              <UserRoundCog className="h-4 w-4" aria-hidden />
              Change ARAL tutor
              {aralCount > 0 && aralCount < selectedCount ? (
                <span className="ml-auto text-xs tabular-nums text-muted-foreground">
                  {aralCount} in ARAL
                </span>
              ) : null}
            </DropdownMenuItem>
          ) : null}

          {onRequestTransfer ? (
            <DropdownMenuItem
              disabled={!hasSelection || pending}
              onSelect={() => requestAnimationFrame(onRequestTransfer)}
            >
              <ArrowLeftRight className="h-4 w-4" aria-hidden />
              Request transfer
            </DropdownMenuItem>
          ) : null}

          <DropdownMenuSeparator />

          {PLANNED.map(({ key, label, icon: Icon }) => (
            <DropdownMenuItem key={key} disabled>
              <Icon className="h-4 w-4" aria-hidden />
              {label}
              <span className="ml-auto text-2xs font-medium uppercase tracking-wide text-muted-foreground">
                Soon
              </span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      {hasSelection ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={pending}
          onClick={onArchive}
        >
          <UserMinus className="h-4 w-4" aria-hidden />
          Remove
        </Button>
      ) : null}

    </div>
  );
}
