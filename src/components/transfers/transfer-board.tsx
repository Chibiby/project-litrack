"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Building2, Inbox, Send } from "lucide-react";
import type { SchoolTransferKind } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { PageNav } from "@/components/ui/pagination";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { Tip } from "@/components/ui/tip";
import { ConfirmAction } from "@/components/confirm-action";
import { invalidateNavWarm } from "@/components/nav-prefetcher";
import { ListNavigationProvider, useListNavigate, useListPending } from "@/components/nav/list-navigation";
import { ListFilterBar, type ListFilterField } from "@/components/admin/management/list-filter-bar";
import {
  LIST_TOOLBAR_BUTTON,
  ListToolbarControls,
  useListHiddenColumns,
  type ListColumn,
} from "@/components/admin/management/list-toolbar";
import { cancelSchoolTransfers } from "@/lib/actions/school-transfer";
import { SCHOOL_TRANSFER_KIND_LABELS } from "@/lib/constants/enum-labels";
import type {
  PlacementOptions,
  TransferCandidate,
  ScopeTransferRow,
  TransferKindParam,
  TransferTarget,
  TransferTotals,
} from "@/lib/transfers/queries";
import { PAGE_SIZE_PARAM, parsePageSize } from "@/lib/ui/list-view-prefs";
import { callAction } from "@/lib/ui/call-action";
import { ToastedError, toastFailure } from "@/lib/ui/toast-failure";
import { useIsCompact } from "@/hooks/use-is-phone";
import { cn } from "@/lib/utils";
import { CandidateTable } from "./transfer-table";
import { TransferTotalsCard } from "@/components/admin/management/summary-cards";
import { countOf, SendTransferDialog } from "./send-transfer-dialog";
import { AcceptTransferDialog, DeclineTransferDialog } from "./accept-transfer-dialog";
import { groupHistory, TransferHistoryPanel } from "./transfer-history-panel";

/** Remembers rows per page, spacing and hidden columns for this list. */
const TRANSFER_LIST = "admin-transfers";
const DEFAULT_PAGE_SIZE = 50;
/** Fifty stacked rows push the history below out of reach on a phone. */
const COMPACT_PAGE_SIZE = 10;
/** A kind to its `?kind=` value (TRANSFER_KIND_PARAMS reversed; that module is server-only). */
const KIND_PARAM: Record<SchoolTransferKind, TransferKindParam> = {
  LEARNER: "learners",
  TEACHER: "teachers",
  ARAL_VOLUNTEER: "aral-volunteers",
};
const COLUMNS: readonly ListColumn[] = [
  { key: "details", label: "Details" },
  { key: "status", label: "Status" },
];

export interface TransferBoardProps {
  /** The kind tabs, at the top of the list card. */
  header?: ReactNode;
  /** Every transfer in the admin's scope, all kinds (not just the picked school). */
  totals: TransferTotals;
  /** The scope's transfers for the history panel: every school, every kind. */
  history: ScopeTransferRow[];
  basePath: string;
  /** Every school the admin may act for; the sender picker lists them. */
  schools: { id: string; name: string }[];
  /**
   * A School Head's page: the sender is their own school, so there is no
   * picker and links carry no `school` param. `keepQuery` (a Super Admin's
   * `schoolId=…` view) rides along on every link instead.
   */
  lockedSchool?: { keepQuery?: string };
  /** The school they are moving from. */
  schoolId: string;
  kind: SchoolTransferKind;
  kindParam: TransferKindParam;
  division: string | null;
  targets: TransferTarget[];
  candidates: TransferCandidate[];
  placement: PlacementOptions;
}

/**
 * The admin Transfers page in the Teachers layout (owner request 2026-11-27):
 * the sender school is picked in the list's own toolbar, the people to send
 * are ticked in the list, Send sits after the search box, and the waiting
 * and answered transfers sit in a history panel on the right, from the top of
 * the page down, where the figures' chart would be (7/10 · 3/10).
 * Search, grade and rows per page live in the URL; the list itself is the
 * school's whole roster, filtered here.
 */
export function TransferBoard(props: TransferBoardProps) {
  return (
    <ListNavigationProvider>
      <Board {...props} />
    </ListNavigationProvider>
  );
}

function Board({
  header,
  totals,
  history,
  basePath,
  schools,
  lockedSchool,
  schoolId,
  kind,
  kindParam,
  division,
  targets,
  candidates,
  placement,
}: TransferBoardProps) {
  const router = useRouter();
  const navigate = useListNavigate();
  const pending = useListPending();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();
  const hidden = useListHiddenColumns(TRANSFER_LIST);

  const q = searchParams.get("q")?.trim() ?? "";
  const grade = searchParams.get("grade") ?? "";
  const defaultPageSize = useIsCompact() ? COMPACT_PAGE_SIZE : DEFAULT_PAGE_SIZE;
  const pageSize = parsePageSize(searchParams.get(PAGE_SIZE_PARAM) ?? undefined, defaultPageSize);

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [sendIds, setSendIds] = useState<string[] | null>(null);
  const [cancelIds, setCancelIds] = useState<string[] | null>(null);
  const [acceptIds, setAcceptIds] = useState<string[] | null>(null);
  const [declineIds, setDeclineIds] = useState<string[] | null>(null);

  const groups = [...new Set(candidates.map((c) => c.group).filter(Boolean))];
  const needle = q.toLowerCase();
  const matching = candidates.filter(
    (c) => (!needle || c.name.toLowerCase().includes(needle)) && (!grade || c.group === grade)
  );
  // A new search, grade or page size starts again at page 1.
  const pageKey = `${needle}|${grade}|${pageSize}`;
  const [pageState, setPageState] = useState({ key: pageKey, page: 1 });
  const totalPages = Math.max(1, Math.ceil(matching.length / pageSize));
  const page = Math.min(pageState.key === pageKey ? pageState.page : 1, totalPages);
  const pageStart = (page - 1) * pageSize;
  const shown = matching.slice(pageStart, pageStart + pageSize);

  const open = new Set(candidates.filter((c) => c.pendingTo === null).map((c) => c.id));
  const picked = [...selected].filter((id) => open.has(id));
  // A refresh can drop people; keep only ticks still on the list.
  const [prevCandidates, setPrevCandidates] = useState(candidates);
  if (prevCandidates !== candidates) {
    setPrevCandidates(candidates);
    setSelected((prev) => new Set([...prev].filter((id) => open.has(id))));
  }

  const people = kind === "ARAL_VOLUNTEER" ? "ARAL volunteers" : SCHOOL_TRANSFER_KIND_LABELS[kind].toLowerCase();
  const noDivision = !division?.trim();
  const noTargets = !noDivision && targets.length === 0;
  const entries = groupHistory(history);

  const settle = () => {
    setSelected(new Set());
    startTransition(() => {
      invalidateNavWarm();
      router.refresh();
    });
  };

  const toggle = (id: string, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  // "Select all" means the rows on this page, so a tick never reaches people
  // the user has not seen.
  const toggleAll = (on: boolean) => {
    const onScreen = shown.filter((c) => c.pendingTo === null).map((c) => c.id);
    setSelected((prev) => {
      const next = new Set(prev);
      for (const id of onScreen) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  };

  const cancel = async (ids: string[]) => {
    const res = await callAction(() => cancelSchoolTransfers({ schoolId, ids }));
    if (!res.ok) {
      toastFailure(res);
      throw new ToastedError(res.error);
    }
    toast.success(`${countOf(res.data.count, kind)} kept here. The transfer was cancelled.`);
    settle();
  };

  const listHref = (id: string, param: TransferKindParam) =>
    lockedSchool
      ? `${basePath}?${lockedSchool.keepQuery ? `${lockedSchool.keepQuery}&` : ""}kind=${param}`
      : `${basePath}?school=${encodeURIComponent(id)}&kind=${param}`;
  const pickSchool = (id: string) => {
    if (!id || id === schoolId) return;
    // A new sender starts the list over: its own roster, no search or grade.
    navigate(listHref(id, kindParam), { scroll: false });
  };
  // A waiting transfer of another school or kind opens the list where it can be answered.
  const openSchool = (id: string, to: SchoolTransferKind) =>
    navigate(listHref(lockedSchool ? schoolId : id, KIND_PARAM[to]), { scroll: false });

  const fields: ListFilterField[] =
    groups.length > 1
      ? [{ key: "grade", label: "Grade", allLabel: "All grades", value: grade, options: groups.map((g) => ({ value: g, label: g })) }]
      : [];

  const sendBlocked = noDivision || noTargets;
  const sendLabel = picked.length > 0 ? `Send ${countOf(picked.length, kind)}` : `Tick ${people} to send`;

  return (
    <div className="grid gap-4 lg:grid-cols-10 lg:items-start">
      <div className="min-w-0 space-y-4 lg:col-span-7">
      <TransferTotalsCard
        total={totals.total}
        pending={totals.waiting}
        accepted={totals.accepted}
        declined={totals.declined}
      />
      <div className="min-w-0 space-y-3 overflow-hidden rounded-lg border border-border/60 bg-card">
        {/* The kind tabs head the list card, above the sender picker (owner request 2026-11-27). */}
        {header ? <div className="px-3 pt-2 sm:px-4">{header}</div> : null}
        <div className={cn("flex flex-wrap items-start gap-x-3 gap-y-2 px-3 sm:px-4", !header && "pt-4")}>
          {lockedSchool ? null : (
          <div className="w-full shrink-0 sm:w-60">
            <label htmlFor="transfer-sender" className="sr-only">
              School they are moving from
            </label>
            <SearchableSelect
              id="transfer-sender"
              chevron="down"
              value={schoolId}
              onValueChange={pickSchool}
              options={schools.map((s) => ({ value: s.id, label: s.name }))}
              leadingIcon={<Building2 className="size-4 text-muted-foreground" aria-hidden />}
              placeholder="Choose a school"
              searchPlaceholder="Search schools…"
              emptyMessage="No school matches."
              disabled={pending}
              triggerClassName={cn("h-11 lg:h-9")}
            />
          </div>
          )}
          <div role="search" aria-label={`Find ${people}`} className="min-w-0 flex-1 basis-full sm:basis-0">
            <ListFilterBar
              basePath={basePath}
              q={q}
              resultCount={matching.length}
              searchLabel={`Search ${people}`}
              labelVisible={false}
              searchPlaceholder="Search by name…"
              fields={fields}
              keepParams={["school", "schoolId", "kind"]}
              beforeFilter={
                <Tip label={sendBlocked ? "No school to send to" : sendLabel}>
                  <Button
                    type="button"
                    variant="outline"
                    className={cn(LIST_TOOLBAR_BUTTON, picked.length > 0 && "border-primary/50 text-primary")}
                    disabled={sendBlocked || picked.length === 0}
                    onClick={() => setSendIds(picked)}
                    aria-label={sendLabel}
                  >
                    <Send className="size-4" aria-hidden />
                    <span className="max-sm:sr-only">
                      Send{picked.length > 0 ? <span className="tabular-nums"> ({picked.length})</span> : null}
                    </span>
                  </Button>
                </Tip>
              }
              toolbar={
                <ListToolbarControls
                  list={TRANSFER_LIST}
                  basePath={basePath}
                  columns={COLUMNS}
                  defaultPageSize={defaultPageSize}
                  noun={people}
                />
              }
            />
          </div>
        </div>

        <div className="space-y-3 px-3 pb-4 sm:px-4">
          {noDivision ? (
            <Callout variant="warning" className="max-w-2xl">
              Set this school&apos;s division before transferring. Transfers go only to schools in the same division.
            </Callout>
          ) : noTargets ? (
            <Callout variant="info" className="max-w-2xl">
              There is no other active school in {division} to transfer to yet.
            </Callout>
          ) : null}

          {candidates.length === 0 ? (
            <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
              <Inbox className="size-4" aria-hidden />
              No {people} to transfer.
            </p>
          ) : matching.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">No {people} match your search.</p>
          ) : (
            <CandidateTable
              candidates={shown}
              selected={selected}
              onToggle={toggle}
              onToggleAll={toggleAll}
              label={SCHOOL_TRANSFER_KIND_LABELS[kind]}
              list={TRANSFER_LIST}
              hidden={hidden}
            />
          )}
          {totalPages > 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3 text-sm">
              <span className="text-muted-foreground">
                Showing {(pageStart + 1).toLocaleString()}–{Math.min(pageStart + pageSize, matching.length).toLocaleString()} of{" "}
                {matching.length.toLocaleString()}
              </span>
              <PageNav
                page={page}
                totalPages={totalPages}
                label="Transfer list pages"
                onPageChange={(next) => setPageState({ key: pageKey, page: next })}
              />
            </div>
          ) : null}
        </div>
      </div>
      </div>

      <div className="min-w-0 lg:col-span-3 lg:self-stretch">
        <TransferHistoryPanel
          entries={entries}
          schoolId={schoolId}
          kind={kind}
          onAccept={setAcceptIds}
          onDecline={setDeclineIds}
          onCancel={setCancelIds}
          onOpen={openSchool}
          ownSchoolOnly={lockedSchool !== undefined}
        />
      </div>

      <SendTransferDialog
        schoolId={schoolId}
        kind={kind}
        ids={sendIds}
        targets={targets}
        onClose={() => setSendIds(null)}
        onDone={settle}
      />
      <AcceptTransferDialog
        schoolId={schoolId}
        kind={kind}
        ids={acceptIds}
        placement={placement}
        onClose={() => setAcceptIds(null)}
        onDone={settle}
      />
      <DeclineTransferDialog
        schoolId={schoolId}
        kind={kind}
        ids={declineIds}
        onClose={() => setDeclineIds(null)}
        onDone={settle}
      />
      {cancelIds ? (
        <ConfirmAction
          open
          onOpenChange={(next) => {
            if (!next) setCancelIds(null);
          }}
          title={`Cancel ${countOf(cancelIds.length, kind)}?`}
          description="They stay at their school. The receiving school can no longer accept them."
          confirmLabel="Cancel transfer"
          cancelLabel="Keep waiting"
          onConfirm={() => cancel(cancelIds)}
        />
      ) : null}
    </div>
  );
}
