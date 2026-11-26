"use client";

import { Separator } from "@/components/ui/separator";
import { UserAvatar } from "@/components/user-avatar";
import { AccountRowActions } from "@/components/admin/account-row-actions";
import {
  AccountProfileSections,
  DeleteProfilePhotoButton,
  useAccountProfile,
} from "@/components/admin/account-profile-dialog";
import { ListSidePanel } from "@/components/admin/management/list-side-panel";
import { USER_ROLE_LABELS } from "@/lib/constants/enum-labels";
import type { AccountRow } from "@/lib/admin/accounts";

/** One account's profile with its controls on top (Sign in as, Reset, Delete photo). */
export function AccountProfilePanel({ row }: { row: AccountRow }) {
  const state = useAccountProfile(row.id, true);
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <UserAvatar name={row.fullName} avatarPath={row.avatarPath} size={56} variant="full" eager />
        <div className="min-w-0 space-y-0.5">
          <h2 className="truncate text-base font-semibold">{row.fullName}</h2>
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

/** The account picked in the list: a side panel from `lg` up, a sheet below. */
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
  return (
    <ListSidePanel noun={noun} title={row?.fullName ?? null} onClose={onClose}>
      {row ? <AccountProfilePanel key={row.id} row={row} /> : null}
    </ListSidePanel>
  );
}
