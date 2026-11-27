"use client";

import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { UserAvatar } from "@/components/user-avatar";
import { ProgramBadges } from "@/components/admin/management/learners-directory";
import { GENDER_LABELS } from "@/lib/constants/enum-labels";
import type { LearnerHubRow } from "@/lib/admin/management";

/**
 * The picked learner in a list's side panel, from the list row alone: no
 * extra read, so it shows nothing the list does not already carry. Used where
 * the full admin profile is not offered (district admins, School Heads).
 * `actions` sits under the header, where the admin panel has Edit.
 */
export function LearnerFactsPanel({
  row,
  showSchool = true,
  actions,
}: {
  row: LearnerHubRow;
  showSchool?: boolean;
  actions?: ReactNode;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <UserAvatar name={row.fullName} avatarPath={null} size={56} variant="full" />
        <div className="min-w-0 space-y-0.5">
          <h2 className="truncate text-base font-semibold">{row.fullName}</h2>
          <p className="truncate text-sm text-muted-foreground">
            {row.gradeLabel}
            {row.sectionName ? ` · ${row.sectionName}` : ""}
          </p>
        </div>
      </div>
      {row.isAral || row.isIp || row.archived ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {row.isAral || row.isIp ? <ProgramBadges row={row} /> : null}
          {row.archived ? <Badge variant="outline">Removed</Badge> : null}
        </div>
      ) : null}
      {actions}
      <Separator />
      <section className="space-y-2 text-sm">
        <h3 className="font-semibold text-foreground">Profile</h3>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-muted-foreground [&_dd]:min-w-0 [&_dd]:break-words [&_dd]:text-foreground">
          <dt>Sex</dt>
          <dd>{GENDER_LABELS[row.gender]}</dd>
          {showSchool ? (
            <>
              <dt>School</dt>
              <dd>{row.school.name}</dd>
            </>
          ) : null}
          <dt>Grade</dt>
          <dd>{row.gradeLabel}</dd>
          <dt>Section</dt>
          <dd>{row.sectionName ?? "—"}</dd>
          <dt>ARAL</dt>
          <dd>{row.isAral ? "In the program" : "Not in ARAL"}</dd>
          <dt>IP learner</dt>
          <dd>{row.isIp ? "Yes" : "No"}</dd>
        </dl>
      </section>
    </div>
  );
}
