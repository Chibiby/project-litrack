"use client";

import type { ReactNode } from "react";
import { ListSidePanel } from "@/components/admin/management/list-side-panel";
import { NoValue } from "@/components/ui/table";

export type SchoolPanelRow = {
  name: string;
  schoolIdCode: string;
  region?: string | null;
  division?: string | null;
  district?: string | null;
  users?: number;
  learners?: number;
};

/**
 * The picked school beside the admin Schools list, as on Teachers (owner
 * request 2026-11-27): name, ID and status, the row's controls, then its facts.
 * The badges and controls come from the table so both stay one implementation.
 */
export function SchoolSidePanel({
  school,
  badges,
  actions,
  onClose,
}: {
  school: SchoolPanelRow | null;
  /** Status and demo badges for the picked school. */
  badges?: ReactNode;
  /** The picked school's controls (view, switch off, reset head, remove, open as head). */
  actions?: ReactNode;
  onClose: () => void;
}) {
  return (
    <ListSidePanel noun="school" title={school?.name ?? null} onClose={onClose}>
      {school ? (
        <div className="space-y-4">
          <div className="min-w-0 space-y-1">
            <h2 className="truncate text-base font-semibold" title={school.name}>
              {school.name}
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span className="tabular-nums">ID {school.schoolIdCode}</span>
              {badges}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1">{actions}</div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border/60 pt-4 text-sm">
            {[
              { label: "Region", value: school.region },
              { label: "Division", value: school.division },
              { label: "District", value: school.district },
              { label: "Users", value: (school.users ?? 0).toLocaleString() },
              { label: "Learners", value: (school.learners ?? 0).toLocaleString() },
            ].map((item) => (
              <div key={item.label} className="min-w-0">
                <dt className="text-xs text-muted-foreground">{item.label}</dt>
                <dd className="truncate font-medium tabular-nums" title={item.value ?? undefined}>
                  {item.value || <NoValue />}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}
    </ListSidePanel>
  );
}
