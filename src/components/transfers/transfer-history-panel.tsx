"use client";

import type { SchoolTransferKind } from "@prisma/client";
import { ArrowRight, Ban, CheckCircle2, Clock, History, XCircle, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SCHOOL_TRANSFER_KIND_LABELS, SCHOOL_TRANSFER_STATUS_LABELS } from "@/lib/constants/enum-labels";
import { SCHOOL_TIME_ZONE } from "@/lib/date-keys";
import type { ScopeTransferRow } from "@/lib/transfers/queries";
import { cn } from "@/lib/utils";
import { countOf } from "./send-transfer-dialog";

type Tone = { icon: LucideIcon; text: string; dot: string };

const TONES: Record<ScopeTransferRow["status"], Tone> = {
  PENDING: { icon: Clock, text: "text-warning-700 dark:text-warning-300", dot: "bg-warning-100 text-warning-700 dark:bg-warning-500/15 dark:text-warning-300" },
  ACCEPTED: { icon: CheckCircle2, text: "text-success-700 dark:text-success-300", dot: "bg-success-100 text-success-700 dark:bg-success-500/15 dark:text-success-300" },
  DECLINED: { icon: XCircle, text: "text-destructive", dot: "bg-destructive/10 text-destructive" },
  CANCELLED: { icon: Ban, text: "text-muted-foreground", dot: "bg-muted text-muted-foreground" },
  EXPIRED: { icon: Ban, text: "text-muted-foreground", dot: "bg-muted text-muted-foreground" },
};

/** One timeline entry: the people one request sent together, in one state. */
export type HistoryEntry = {
  key: string;
  ids: string[];
  names: string[];
  kind: SchoolTransferKind;
  fromSchoolId: string;
  fromSchoolName: string;
  toSchoolId: string;
  toSchoolName: string;
  /** PENDING here always means still waiting: run-out requests arrive as EXPIRED. */
  status: ScopeTransferRow["status"];
  createdAt: string;
};

/** One entry per request and state, newest first. */
export function groupHistory(rows: ScopeTransferRow[]): HistoryEntry[] {
  const byKey = new Map<string, HistoryEntry>();
  for (const row of rows) {
    const key = `${row.batchId}:${row.status}`;
    const entry = byKey.get(key);
    if (entry) {
      entry.ids.push(row.id);
      entry.names.push(row.personName);
      if (row.createdAt > entry.createdAt) entry.createdAt = row.createdAt;
    } else {
      byKey.set(key, {
        key,
        ids: [row.id],
        names: [row.personName],
        kind: row.kind,
        fromSchoolId: row.fromSchoolId,
        fromSchoolName: row.fromSchoolName,
        toSchoolId: row.toSchoolId,
        toSchoolName: row.toSchoolName,
        status: row.status,
        createdAt: row.createdAt,
      });
    }
  }
  return [...byKey.values()].sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
}

function longDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: SCHOOL_TIME_ZONE,
  });
}

/**
 * Every transfer in the admin's scope beside the list (owner request
 * 2026-11-27): what still waits, then what was answered in the last 90 days.
 * A waiting entry of the school and kind open in the list gets its Accept,
 * Decline or Cancel here; any other waiting entry gets Open, which switches
 * the list to the school that has to act on it.
 */
export function TransferHistoryPanel({
  entries,
  schoolId,
  kind,
  onAccept,
  onDecline,
  onCancel,
  onOpen,
  ownSchoolOnly = false,
}: {
  entries: HistoryEntry[];
  /** The school open in the list: its waiting entries can be answered here. */
  schoolId: string;
  /** The kind open in the list. */
  kind: SchoolTransferKind;
  onAccept: (ids: string[]) => void;
  onDecline: (ids: string[]) => void;
  onCancel: (ids: string[]) => void;
  /** Open the list on this school and kind. */
  onOpen: (schoolId: string, kind: SchoolTransferKind) => void;
  /**
   * A School Head's panel: every entry is their own school's, so a transfer of
   * another kind opens that kind here instead of naming the other school.
   */
  ownSchoolOnly?: boolean;
}) {
  const waiting = entries.filter((e) => e.status === "PENDING").length;
  return (
    <aside
      aria-labelledby="transfer-history-title"
      className="min-w-0 snow-cap rounded-lg border border-border/60 bg-card p-4 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto lg:overscroll-contain"
    >
      <div className="flex items-center gap-2 pb-3">
        <History className="size-5 text-primary" aria-hidden />
        <h2 id="transfer-history-title" className="text-base font-semibold">
          Transfer history
        </h2>
        {waiting > 0 ? (
          <span className="ml-auto rounded-full bg-warning-400 text-warning-950 px-2 py-0.5 text-xs font-semibold tabular-nums">
            {waiting} waiting
          </span>
        ) : null}
      </div>
      {entries.length === 0 ? (
        <div className="flex flex-col items-center gap-2 px-2 py-10 text-center text-sm text-muted-foreground">
          <History className="size-6" aria-hidden />
          <p className="font-medium text-foreground">No transfers yet</p>
          <p>Transfers sent or received in the last 90 days show here.</p>
        </div>
      ) : (
        <ol>
          {entries.map((entry, i) => {
            const tone = TONES[entry.status];
            const Icon = tone.icon;
            const live = entry.status === "PENDING";
            const sameKind = entry.kind === kind;
            const receiving = live && sameKind && entry.toSchoolId === schoolId;
            const sending = live && sameKind && entry.fromSchoolId === schoolId;
            const ours = ownSchoolOnly && (entry.toSchoolId === schoolId || entry.fromSchoolId === schoolId);
            const others = entry.names.length - 1;
            return (
              <li key={entry.key} className="relative flex gap-3 pb-4 last:pb-0">
                {i < entries.length - 1 ? (
                  <span className="absolute bottom-0 left-3 top-7 w-px bg-border" aria-hidden />
                ) : null}
                <span className={cn("relative flex size-6 shrink-0 items-center justify-center rounded-full", tone.dot)}>
                  <Icon className="size-3.5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1 space-y-0.5 text-sm">
                  <p className={cn("text-xs font-semibold", tone.text)}>
                    {live ? "Waiting for an answer" : SCHOOL_TRANSFER_STATUS_LABELS[entry.status]}
                  </p>
                  <p className="truncate font-medium" title={entry.names.join(", ")}>
                    {entry.names[0]}
                    {others > 0 ? <span className="text-muted-foreground"> and {others} more</span> : null}
                  </p>
                  <p className="flex min-w-0 items-center gap-1 text-muted-foreground" title={`${entry.fromSchoolName} to ${entry.toSchoolName}`}>
                    <span className="truncate">{entry.fromSchoolName}</span>
                    <ArrowRight className="size-3 shrink-0" aria-label="to" />
                    <span className="truncate">{entry.toSchoolName}</span>
                  </p>
                  <p className="text-xs tabular-nums text-muted-foreground">
                    {longDate(entry.createdAt)} · {countOf(entry.ids.length, entry.kind)}
                  </p>
                  {live ? (
                    <div className="flex flex-wrap gap-2 pt-1.5">
                      {receiving ? (
                        <>
                          <Button type="button" size="sm" onClick={() => onAccept(entry.ids)}>
                            Accept
                          </Button>
                          <Button type="button" size="sm" variant="outline" onClick={() => onDecline(entry.ids)}>
                            Decline
                          </Button>
                        </>
                      ) : sending ? (
                        <Button type="button" size="sm" variant="outline" onClick={() => onCancel(entry.ids)}>
                          Cancel transfer
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => onOpen(ours ? schoolId : entry.toSchoolId, entry.kind)}
                          aria-label={
                            ours
                              ? `Open ${SCHOOL_TRANSFER_KIND_LABELS[entry.kind]} to ${entry.toSchoolId === schoolId ? "answer" : "cancel"}`
                              : `Open ${entry.toSchoolName} to answer`
                          }
                        >
                          Open {ours ? SCHOOL_TRANSFER_KIND_LABELS[entry.kind] : entry.toSchoolName}
                        </Button>
                      )}
                    </div>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </aside>
  );
}
