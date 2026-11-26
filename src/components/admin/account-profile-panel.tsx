"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { MousePointerClick } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { UserAvatar } from "@/components/user-avatar";
import { AccountRowActions } from "@/components/admin/account-row-actions";
import {
  AccountProfileSections,
  DeleteProfilePhotoButton,
  useAccountProfile,
} from "@/components/admin/account-profile-dialog";
import { USER_ROLE_LABELS } from "@/lib/constants/enum-labels";
import type { AccountRow } from "@/lib/admin/accounts";

/** Tailwind `lg`: the side panel sits beside the table from here up. */
const DESKTOP_QUERY = "(min-width: 1024px)";

function subscribe(onChange: () => void) {
  if (typeof window.matchMedia !== "function") return () => {};
  const media = window.matchMedia(DESKTOP_QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function isDesktopNow(): boolean {
  return typeof window.matchMedia !== "function" || window.matchMedia(DESKTOP_QUERY).matches;
}

function useIsDesktop(): boolean {
  return useSyncExternalStore(subscribe, isDesktopNow, () => true);
}

/** One account's profile with its controls on top (Sign in as, Reset, Delete photo). */
export function AccountProfilePanel({ row, title }: { row: AccountRow; title?: ReactNode }) {
  const state = useAccountProfile(row.id, true);
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <UserAvatar name={row.fullName} avatarPath={row.avatarPath} size={56} variant="full" eager />
        <div className="min-w-0 space-y-0.5">
          {title ?? <h2 className="truncate text-base font-semibold">{row.fullName}</h2>}
          <p className="truncate text-sm text-muted-foreground">{USER_ROLE_LABELS[row.role]}</p>
        </div>
      </div>
      <div className="space-y-2">
        <AccountRowActions row={row} align="start" showViewProfile={false} />
        <DeleteProfilePhotoButton row={row} />
      </div>
      <Separator />
      <AccountProfileSections {...state} />
    </div>
  );
}

/**
 * The profile of the row picked in the list. From `lg` up it is a panel beside
 * the table that scrolls on its own; below that it opens as a sheet, since a
 * panel under a long table would be out of sight.
 */
export function AccountProfileSidePanel({
  row,
  noun,
  onClose,
}: {
  row: AccountRow | null;
  /** Singular, lower case: "teacher". */
  noun: string;
  onClose: () => void;
}) {
  const isDesktop = useIsDesktop();

  if (isDesktop) {
    return (
      <aside
        aria-label={`Selected ${noun}`}
        className="min-w-0 rounded-lg border border-border/60 bg-card p-4 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto lg:overscroll-contain"
      >
        {row ? (
          <AccountProfilePanel key={row.id} row={row} />
        ) : (
          <div className="flex flex-col items-center gap-2 px-2 py-12 text-center text-sm text-muted-foreground">
            <MousePointerClick className="size-6" aria-hidden />
            <p className="font-medium text-foreground">No {noun} selected</p>
            <p>Click a {noun} in the list to see their profile and account controls here.</p>
          </div>
        )}
      </aside>
    );
  }

  return (
    <Sheet open={row !== null} onOpenChange={(open) => (open ? undefined : onClose())}>
      <SheetContent side="right" aria-describedby={undefined} className="w-full overflow-y-auto sm:max-w-md">
        {row ? (
          <AccountProfilePanel
            key={row.id}
            row={row}
            title={<SheetTitle className="truncate pr-10 text-base">{row.fullName}</SheetTitle>}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
