"use client";

import type { SchoolTransferKind } from "@prisma/client";
import { Ban, CheckCircle2, Clock, History, XCircle, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SCHOOL_TRANSFER_STATUS_LABELS } from "@/lib/constants/enum-labels";
import { SCHOOL_TIME_ZONE } from "@/lib/date-keys";
import type { TransferRow } from "@/lib/transfers/queries";
import { cn } from "@/lib/utils";
import { countOf } from "./send-transfer-dialog";

/** Where a row came from: a live waiting list, or the 90-day history. */
export type HistorySource = "outgoing" | "incoming" | "history";

type Tone = { icon: LucideIcon; text: string; dot: string };

const TONES: Record<"WAITING" | TransferRow["status"], Tone> = {
  WAITING: { icon: Clock, text: "text-warning-700 dark:text-warning-300", dot: "bg-warning-100 text-warning-700 dark:bg-warning-500/15 dark:text-warning-300" },
  PENDING: { icon: Clock, text: "text-muted-foreground", dot: "bg-muted text-muted-foreground" },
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
  direction: TransferRow["direction"];
  otherSchoolName: string;
  /** Still waiting for an answer and not yet expired. */
  live: boolean;
  status: TransferRow["status"];
  createdAt: string;
};

/**
 * The waiting lists and the 90-day history, one entry per request and state,
 * newest first. A row of the history that is still PENDING has run out.
 */
export function groupHistory(rows: { source: HistorySource; row: TransferRow }[]): HistoryEntry[] {
  const byKey = new Map<string, HistoryEntry>();
  for (const { source, row } of rows) {
    const live = source !== "history" && row.status === "PENDING";
    const status = !live && row.status === "PENDING" ? "EXPIRED" : row.status;
    const key = `${row.batchId}:${row.direction}:${status}:${live}`;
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
        direction: row.direction,
        otherSchoolName: row.otherSchoolName,
        live,
        status,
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
 * Transfers of the picked school beside the list (owner request 2026-11-27):
 * what waits for an answer, with its Accept, Decline or Cancel, then what was
 * answered in the last 90 days. Replaces the Outgoing, Incoming and History
 * tabs of the admin Transfers page.
 */
export function TransferHistoryPanel({
  entries,
  schoolName,
  kind,
  onAccept,
  onDecline,
  onCancel,
}: {
  entries: HistoryEntry[];
  /** The picked school: one end of every entry. */
  schoolName: string;
  kind: SchoolTransferKind;
  onAccept: (ids: string[]) => void;
  onDecline: (ids: string[]) => void;
  onCancel: (ids: string[]) => void;
}) {
  const waitingIn = entries.filter((e) => e.live && e.direction === "incoming").length;
  return (
    <aside
      aria-labelledby="transfer-history-title"
      className="min-w-0 rounded-lg border border-border/60 bg-card p-4 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto lg:overscroll-contain"
    >
      <div className="flex items-center gap-2 pb-3">
        <History className="size-5 text-primary" aria-hidden />
        <h2 id="transfer-history-title" className="text-base font-semibold">
          Transfer history
        </h2>
        {waitingIn > 0 ? (
          <span className="ml-auto rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold tabular-nums text-secondary-foreground">
            {waitingIn} to answer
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
        <ol className="space-y-0">
          {entries.map((entry, i) => {
            const tone = TONES[entry.live ? "WAITING" : entry.status];
            const Icon = tone.icon;
            const from = entry.direction === "outgoing" ? schoolName : entry.otherSchoolName;
            const to = entry.direction === "outgoing" ? entry.otherSchoolName : schoolName;
            const label = entry.live
              ? entry.direction === "incoming"
                ? "Waiting for your answer"
                : "Waiting for their answer"
              : SCHOOL_TRANSFER_STATUS_LABELS[entry.status];
            const others = entry.names.length - 1;
            return (
              <li key={entry.key} className="relative flex gap-3 pb-4 last:pb-0">
                {i < entries.length - 1 ? (
                  <span className="absolute left-3 top-7 -bottom-0 w-px bg-border" aria-hidden />
                ) : null}
                <span className={cn("relative flex size-6 shrink-0 items-center justify-center rounded-full", tone.dot)}>
                  <Icon className="size-3.5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1 space-y-0.5 text-sm">
                  <p className={cn("text-xs font-semibold", tone.text)}>{label}</p>
                  <p className="truncate font-medium" title={entry.names.join(", ")}>
                    {entry.names[0]}
                    {others > 0 ? <span className="text-muted-foreground"> and {others} more</span> : null}
                  </p>
                  <p className="truncate text-muted-foreground" title={`${from} to ${to}`}>
                    {from} <span aria-hidden>→</span>
                    <span className="sr-only">to</span> {to}
                  </p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {longDate(entry.createdAt)} · {countOf(entry.ids.length, kind)}
                  </p>
                  {entry.live ? (
                    <div className="flex flex-wrap gap-2 pt-1.5">
                      {entry.direction === "incoming" ? (
                        <>
                          <Button type="button" size="sm" onClick={() => onAccept(entry.ids)}>
                            Accept
                          </Button>
                          <Button type="button" size="sm" variant="outline" onClick={() => onDecline(entry.ids)}>
                            Decline
                          </Button>
                        </>
                      ) : (
                        <Button type="button" size="sm" variant="outline" onClick={() => onCancel(entry.ids)}>
                          Cancel transfer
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
