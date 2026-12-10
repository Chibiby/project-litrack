"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  useTransition,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, ChevronDown, MessageSquare, MoreVertical, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { LearnerAvatar } from "@/components/learners/learner-avatar";
import {
  WEEKLY_READING_COMPREHENSION_LEVEL_LABELS,
  WEEKLY_WORD_RECOGNITION_LEVEL_LABELS,
  isEarlyGradeReadingBand,
  labelReadingProfile,
} from "@/lib/constants/enum-labels";
import {
  isLegacyReadingValue,
  isReadingRecordComplete,
  languagesForGrade,
  readingProfileOptionsForGrade,
} from "@/lib/reading/policy";
import { TONE_EMPTY, TONE_NA, rampTone } from "@/lib/reading/level-tone";
import { cn } from "@/lib/utils";
import { bulkRecordMonthlyReadingLevel } from "@/lib/actions/reading-level";
import { callAction } from "@/lib/ui/call-action";
import { toastFailure } from "@/lib/ui/toast-failure";
import { draftStorageKey, useGridDraft } from "@/lib/ui/use-grid-draft";
import { useAutosave } from "@/lib/ui/use-autosave";
import { AutosaveStatusLine } from "@/components/aral/autosave-status";
import { TableFloor } from "@/components/ui/table-floor";

/**
 * Short codes for the badge face. The dropdown always carries the full label.
 *
 * The K3 and G4+ maps cover the SAME legacy `ReadingProfile` values under
 * their two label sets (a Grade 3 sheet reads "Low Emergent", a Grade 5 sheet
 * "Non-decoder" — see `readingProfileLabelsForGradeType`); the rubric map
 * covers the four DISJOINT Kinder/Grade 1/Grade 2 values, so there is no
 * collision merging them in `profileBandFor` below.
 */
const PROFILE_CODES_K3: Record<string, string> = {
  NON_DECODER_LOW_EMERGENT: "LE",
  FRUSTRATION_HIGH_EMERGENT: "HE",
  DEVELOPING: "DV",
  TRANSITIONING: "TR",
  INDEPENDENT_GRADE_READY: "GR",
  // Display only: the old combined level is flagged for re-assessment, never offered.
  INSTRUCTIONAL_DEVELOPING: "DT",
};
const PROFILE_CODES_G4_PLUS: Record<string, string> = {
  NON_DECODER_LOW_EMERGENT: "ND",
  FRUSTRATION_HIGH_EMERGENT: "FR",
  INSTRUCTIONAL_DEVELOPING: "IP",
  DEVELOPING: "DV",
  TRANSITIONING: "TR",
  INDEPENDENT_GRADE_READY: "IPR",
};
/** Kinder/Grade 1/Grade 2 letter/word rubric (docs/reading-policy-spec.md section 2a). */
const PROFILE_CODES_EARLY_RUBRIC: Record<string, string> = {
  CANNOT_NAME_SOUND_LETTERS: "L0",
  LETTER_LEVEL: "L1",
  CV_BLENDING: "L2",
  CVC_BLENDING: "L3",
};
const LEVEL_CODES: Record<string, string> = {
  LEVEL_0: "L0",
  LEVEL_1: "L1",
  LEVEL_2: "L2",
  LEVEL_3: "L3",
  LEVEL_4: "L4",
  LEVEL_5: "L5",
  NA: "N/A",
};

/** Low → high. The enum-label maps list `LEVEL_0` last; the scale starts there. */
const WORD_RECOGNITION_ORDER = [
  "LEVEL_0",
  "LEVEL_1",
  "LEVEL_2",
  "LEVEL_3",
  "LEVEL_4",
  "LEVEL_5",
];
const READING_COMPREHENSION_ORDER = ["LEVEL_0", "LEVEL_1", "LEVEL_2", "LEVEL_3"];

/**
 * Below 760px (measured on the grid) the headings go and each row becomes a
 * twelve-column grid; the same cells are a plain table above it.
 */
const STACKED_TABLE =
  "block [&>tbody]:block [&>thead]:hidden [&_tbody_td]:h-auto @[760px]/grid:table @[760px]/grid:[&>tbody]:table-row-group @[760px]/grid:[&>thead]:table-header-group @[760px]/grid:[&_tbody_td]:h-12";
const BAND_CELL =
  "order-2 self-start px-0.5 pb-0 pt-1.5 @[760px]/grid:px-1 @[760px]/grid:py-2";

type BandOption = { value: string; code: string; label: string; tone: string };

/** One scale: ordered options, each carrying its code, full label, and tint. */
function buildBand(
  order: string[],
  codes: Record<string, string>,
  labels: Record<string, string>,
  includeNa: boolean
): BandOption[] {
  const options = order.map((value, index) => ({
    value,
    code: codes[value] ?? value,
    label: labels[value] ?? value,
    tone: rampTone(index, order.length),
  }));
  if (includeNa && "NA" in labels) {
    options.push({
      value: "NA",
      code: codes.NA ?? "N/A",
      label: labels.NA,
      tone: TONE_NA,
    });
  }
  return options;
}

const WORD_RECOGNITION_BAND = buildBand(
  WORD_RECOGNITION_ORDER,
  LEVEL_CODES,
  WEEKLY_WORD_RECOGNITION_LEVEL_LABELS,
  true
);
const READING_COMPREHENSION_BAND = buildBand(
  READING_COMPREHENSION_ORDER,
  LEVEL_CODES,
  WEEKLY_READING_COMPREHENSION_LEVEL_LABELS,
  true
);

/**
 * The reading profile scale for this grade only, from the shared policy
 * module (`readingProfileOptionsForGrade`, docs/reading-policy-spec.md
 * section 3) rather than a hardcoded four-value order — Kinder/Grade 1/Grade 2
 * show the new letter/word rubric, Grade 11/Grade 12 the restricted SHS three,
 * everything else the original four. A Grade 3 sheet still shows the
 * Kinder–G3 wording and a Grade 5 sheet the G4-and-up wording (`isEarlyGradeReadingBand`
 * is unchanged) — showing every grade's band at once is how the comp reads,
 * but on a page pinned to one grade the others are just noise to filter out.
 */
function profileBandFor(gradeType: string): BandOption[] {
  const options = readingProfileOptionsForGrade(gradeType);
  const legacyCodes = isEarlyGradeReadingBand(gradeType)
    ? PROFILE_CODES_K3
    : PROFILE_CODES_G4_PLUS;
  return options.map((option, index) => ({
    value: option.value,
    code: PROFILE_CODES_EARLY_RUBRIC[option.value] ?? legacyCodes[option.value] ?? option.value,
    label: option.label,
    tone: rampTone(index, options.length),
  }));
}

/**
 * A stored value the grade no longer offers (a Grade 1/Grade 2 row saved under
 * the letter/word rubric before 1.16.0) is appended to that row's options
 * under its original label, so the cell shows what is saved instead of
 * "Not assessed" and the server-side legacy carve-out stays reachable.
 * Mirrors `optionsWithLegacyValue` in learner-form.tsx.
 */
export function bandWithLegacyValue(
  band: BandOption[],
  storedValue: string,
  gradeType: string
): BandOption[] {
  if (
    !storedValue ||
    band.some((option) => option.value === storedValue) ||
    isLegacyReadingValue(storedValue, gradeType)
  ) {
    return band;
  }
  return [
    ...band,
    {
      value: storedValue,
      code: PROFILE_CODES_EARLY_RUBRIC[storedValue] ?? storedValue,
      label: labelReadingProfile(storedValue, gradeType),
      tone: TONE_EMPTY,
    },
  ];
}

/**
 * The old combined Grade 1-3 level, shown on the cell so the teacher can see
 * what is stored but never offered in the list. Amber plus the "Needs update"
 * text under the cell, so the flag does not rest on colour alone.
 */
const TONE_NEEDS_UPDATE =
  "border-warning-500 bg-warning-100 text-warning-900 dark:border-warning-600 dark:bg-warning-950 dark:text-warning-200";

function legacyOptionFor(value: string, gradeType: string): BandOption | null {
  if (!isLegacyReadingValue(value, gradeType)) return null;
  return {
    value,
    code: PROFILE_CODES_K3[value] ?? value,
    label: labelReadingProfile(value, gradeType),
    tone: TONE_NEEDS_UPDATE,
  };
}

export type MonthlyReadingLevelGridLearner = {
  id: string;
  /** Stored Firstname-first name. Kept for the avatar's initials and for
   * anything that speaks the name. */
  fullName: string;
  /** Surname-first display form ("Lastname, Firstname Middlename"), built
   * server-side by `formatListingNameFromRecord`. This is what the Learner
   * column shows and what the server's "Alphabetical" ordering matches. */
  listingName: string;
};

export type MonthlyReadingLevelGridExisting = {
  learnerId: string;
  englishProfile: string | null;
  filipinoProfile: string | null;
  wordRecognitionLevel: string | null;
  readingComprehensionLevel: string | null;
  /**
   * Preserved column, no longer collected or shown here (docs/reading-policy-spec.md
   * section 4c) — kept on the wire shape because the query behind it still
   * selects the real DB value, but nothing in this file reads it. See
   * `existingHasVisibleRow` for why a row whose only stored value is this one
   * must not count as data this grid put there.
   */
  writingLevel: string | null;
  notes: string | null;
};

export type AralMonthlyReadingLevelGridFormHandle = {
  save: () => void;
  /** Like `save`, but resolves true only once the server accepted the levels (or none were pending). */
  persist: () => Promise<boolean>;
  /** Puts every row back to the last saved levels. */
  discard: () => void;
};

type ReadingLevelProgress = {
  /** Every field this grade requires is set — this learner is assessed for the month. */
  completed: number;
  /** Something entered, but not enough to save. */
  partial: number;
  notAssessed: number;
};

type RowState = {
  englishProfile: string;
  filipinoProfile: string;
  wordRecognitionLevel: string;
  readingComprehensionLevel: string;
  notes: string;
};

const EMPTY_ROW: RowState = {
  englishProfile: "",
  filipinoProfile: "",
  wordRecognitionLevel: "",
  readingComprehensionLevel: "",
  notes: "",
};

/**
 * Grade-aware completeness, delegated to the shared policy module
 * (`isReadingRecordComplete`, docs/reading-policy-spec.md section 3) instead
 * of a hardcoded four-field check — Kinder/Grade 1/Grade 2 no longer collect English,
 * so their rows are complete without it.
 */
function isRowComplete(row: RowState | undefined, gradeType: string): boolean {
  if (!row) return false;
  return isReadingRecordComplete(
    {
      englishProfile: row.englishProfile || null,
      filipinoProfile: row.filipinoProfile || null,
      wordRecognitionLevel: row.wordRecognitionLevel || null,
      readingComprehensionLevel: row.readingComprehensionLevel || null,
    },
    gradeType
  );
}

/** Presence, not completeness — grade-independent, unlike `isRowComplete` above. */
/** One learner's row as the bulk save sends it. */
function toEntry(learnerId: string, row: RowState) {
  return {
    learnerId,
    englishProfile: row.englishProfile || undefined,
    filipinoProfile: row.filipinoProfile || undefined,
    wordRecognitionLevel: row.wordRecognitionLevel || undefined,
    readingComprehensionLevel: row.readingComprehensionLevel || undefined,
    notes: row.notes.trim() || undefined,
  };
}

function hasAnyValue(row: RowState | undefined): boolean {
  if (!row) return false;
  return (
    !!row.englishProfile ||
    !!row.filipinoProfile ||
    !!row.wordRecognitionLevel ||
    !!row.readingComprehensionLevel ||
    !!row.notes.trim()
  );
}

/**
 * Whether an existing DB row carries anything this grid could have written —
 * i.e. anything other than a preserved legacy `writingLevel`. Governs
 * `hadRecord` (see its own doc comment): a row that fails this can never enter
 * `clears`, because this UI cannot see what it would be clearing.
 */
function existingHasVisibleRow(row: MonthlyReadingLevelGridExisting): boolean {
  return (
    row.englishProfile != null ||
    row.filipinoProfile != null ||
    row.wordRecognitionLevel != null ||
    row.readingComprehensionLevel != null ||
    !!row.notes?.trim()
  );
}

function toRows(
  learners: MonthlyReadingLevelGridLearner[],
  existing: MonthlyReadingLevelGridExisting[]
): Record<string, RowState> {
  const byLearner = new Map(existing.map((r) => [r.learnerId, r]));
  const init: Record<string, RowState> = {};
  for (const learner of learners) {
    const found = byLearner.get(learner.id);
    init[learner.id] = found
      ? {
          englishProfile: found.englishProfile ?? "",
          filipinoProfile: found.filipinoProfile ?? "",
          wordRecognitionLevel: found.wordRecognitionLevel ?? "",
          readingComprehensionLevel: found.readingComprehensionLevel ?? "",
          notes: found.notes ?? "",
        }
      : { ...EMPTY_ROW };
  }
  return init;
}

/**
 * The grid's own live counts, for the footer strip. Deliberately scoped to the
 * learners on screen: the panel's banner shows the grade-wide figure the server
 * counted, and labelling these two differently ("on this page" vs "this month")
 * is what keeps them from reading as a contradiction.
 */
function countRows(
  rows: Record<string, RowState>,
  ids: string[],
  gradeType: string
): ReadingLevelProgress {
  let completed = 0;
  let partial = 0;
  for (const id of ids) {
    const row = rows[id];
    if (isRowComplete(row, gradeType)) completed += 1;
    else if (hasAnyValue(row)) partial += 1;
  }
  return {
    completed,
    partial,
    notAssessed: ids.length - completed - partial,
  };
}

type Props = {
  /** `YYYY-MM-01` — the month this sheet writes to. */
  monthStartKey: string;
  gradeType: string;
  learners: MonthlyReadingLevelGridLearner[];
  existing: MonthlyReadingLevelGridExisting[];
  /** Row-number offset so numbering continues across pages. */
  indexOffset?: number;
  learnerHrefFor?: (learnerId: string) => string;
  readOnly?: boolean;
  onSavePendingChange?: (pending: boolean) => void;
  /** True while any row differs from the last saved levels. */
  onDirtyChange?: (dirty: boolean) => void;
};

const ROW_FIELDS: (keyof RowState)[] = [
  "englishProfile",
  "filipinoProfile",
  "wordRecognitionLevel",
  "readingComprehensionLevel",
  "notes",
];

function rowsDiffer(
  baseline: Record<string, RowState>,
  rows: Record<string, RowState>
): boolean {
  return Object.entries(rows).some(([id, row]) => {
    const before = baseline[id] ?? EMPTY_ROW;
    return ROW_FIELDS.some((field) => before[field] !== row[field]);
  });
}

export const AralMonthlyReadingLevelGridForm = forwardRef<
  AralMonthlyReadingLevelGridFormHandle,
  Props
>(function AralMonthlyReadingLevelGridForm(
  {
    monthStartKey,
    gradeType,
    learners,
    existing,
    indexOffset = 0,
    learnerHrefFor,
    readOnly,
    onSavePendingChange,
    onDirtyChange,
  },
  ref
) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  /** The rows as last saved (or loaded); the grid is dirty while `rows` differs. */
  const [baseline, setBaseline] = useState(() => toRows(learners, existing));
  const [rows, setRows] = useState(baseline);
  const dirty = useMemo(() => rowsDiffer(baseline, rows), [baseline, rows]);

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  const profileBand = useMemo(() => profileBandFor(gradeType), [gradeType]);
  const includesEnglish = useMemo(
    () => languagesForGrade(gradeType).includes("ENGLISH"),
    [gradeType]
  );
  const learnerIds = useMemo(() => learners.map((l) => l.id), [learners]);
  const progress = useMemo(
    () => countRows(rows, learnerIds, gradeType),
    [rows, learnerIds, gradeType]
  );
  /**
   * Learners who have a stored row for this month with data this grid can
   * actually see (`existingHasVisibleRow`) — never a row whose only stored
   * value is a legacy `writingLevel`, which this UI cannot show or clear
   * (docs/reading-policy-spec.md section 4c). Emptying one of THESE rows means
   * "delete what's there" (`clears`); emptying a row that was never stored, or
   * one that was already writing-only, means nothing visible changed, so it is
   * sent nowhere. Re-seeded whenever a new `existing` prop arrives (e.g. after
   * `router.refresh()`), and updated locally on a successful save so a second
   * save before the refresh lands still sees the first save's effect —
   * mirroring how the weekly grid moves its `initial` baseline forward with
   * `setInitial(rows)`.
   */
  const [hadRecord, setHadRecord] = useState(
    () => new Set(existing.filter(existingHasVisibleRow).map((r) => r.learnerId))
  );
  // Re-seeded whenever a new `existing` prop arrives (e.g. after
  // `router.refresh()`). Adjusted during render (React docs "adjusting state
  // when a prop changes" pattern) rather than an effect.
  const [prevExisting, setPrevExisting] = useState(existing);
  if (existing !== prevExisting) {
    setPrevExisting(existing);
    setHadRecord(new Set(existing.filter(existingHasVisibleRow).map((r) => r.learnerId)));
  }

  useEffect(() => {
    onSavePendingChange?.(pending);
  }, [pending, onSavePendingChange]);

  function setField(learnerId: string, field: keyof RowState, value: string) {
    setRows((prev) => {
      const row = prev[learnerId];
      if (!row) return prev;
      return { ...prev, [learnerId]: { ...row, [field]: value } };
    });
  }

  function clearRow(learnerId: string) {
    setRows((prev) => ({ ...prev, [learnerId]: { ...EMPTY_ROW } }));
    toast.success("Row cleared. Save to keep the change.");
  }

  const persist = useCallback((): Promise<boolean> => {
    if (readOnly || pending) {
      // Refusing without trying must still say so, or "Save and continue" just
      // closes and looks like it did nothing.
      if (pending) toast("Still saving. Try again in a moment.");
      else toast.error("This month is locked, so these levels can't be saved.");
      return Promise.resolve(false);
    }

    const entries = learners
      .filter((learner) => hasAnyValue(rows[learner.id]))
      .map((learner) => toEntry(learner.id, rows[learner.id]!));

    const clears = learners
      .filter((learner) => !hasAnyValue(rows[learner.id]) && hadRecord.has(learner.id))
      .map((learner) => learner.id);

    if (entries.length === 0 && clears.length === 0) {
      toast("Nothing to save yet.");
      // Nothing this grid could send, so what is on screen is as saved as it gets.
      setBaseline(rows);
      return Promise.resolve(true);
    }

    return new Promise<boolean>((resolve) => {
      startTransition(async () => {
        let ok = false;
        try {
          const toastId = toast.loading("Saving monthly reading levels…");
          const res = await callAction(() =>
            bulkRecordMonthlyReadingLevel({
              monthStart: monthStartKey,
              entries,
              clears,
            })
          );
          if (!res.ok) {
            toastFailure(res, { id: toastId });
            return;
          }
          const savedCount = res.data?.upserted ?? entries.length;
          const clearedCount = res.data?.cleared ?? clears.length;
          const message =
            `Saved ${savedCount} learner${savedCount === 1 ? "" : "s"}` +
            (clearedCount > 0 ? `, cleared ${clearedCount}` : "");
          toast.success(message, { id: toastId });
          setHadRecord((prev) => {
            const next = new Set(prev);
            for (const entry of entries) next.add(entry.learnerId);
            for (const learnerId of clears) next.delete(learnerId);
            return next;
          });
          setBaseline(rows);
          router.refresh();
          ok = true;
        } finally {
          resolve(ok);
        }
      });
    });
  }, [readOnly, pending, learners, rows, hadRecord, monthStartKey, router]);

  const handleSave = useCallback(() => {
    if (readOnly || pending) return;
    void persist();
  }, [persist, readOnly, pending]);

  // Unsaved levels survive a reload, an app update, a dropped connection or a
  // frozen tab: they are kept on this device until a save is confirmed.
  useGridDraft({
    storageKey: draftStorageKey("reading-level", monthStartKey),
    enabled: !readOnly,
    baseline,
    rows,
    setRows,
    equal: (a, b) => !ROW_FIELDS.some((f) => (a ?? EMPTY_ROW)[f] !== (b ?? EMPTY_ROW)[f]),
    onRestored: (n) =>
      toast(
        `Restored unsaved reading levels for ${n} learner${n === 1 ? "" : "s"} from earlier. They will save automatically.`
      ),
  });

  /**
   * The autosave's save: only the learners changed since the last save, no
   * toasts, no refresh, and the selects stay enabled so the teacher keeps
   * working. The baseline moves to exactly what was sent.
   */
  const quietSave = useCallback(async (): Promise<boolean> => {
    if (readOnly) return false;
    const snapshot = rows;
    const changed = learners.filter((l) =>
      ROW_FIELDS.some((f) => (baseline[l.id] ?? EMPTY_ROW)[f] !== (snapshot[l.id] ?? EMPTY_ROW)[f])
    );
    const entries = changed
      .filter((l) => hasAnyValue(snapshot[l.id]))
      .map((l) => toEntry(l.id, snapshot[l.id]!));
    const clears = changed
      .filter((l) => !hasAnyValue(snapshot[l.id]) && hadRecord.has(l.id))
      .map((l) => l.id);
    const markSent = () =>
      setBaseline((prev) => ({ ...prev, ...Object.fromEntries(changed.map((l) => [l.id, snapshot[l.id]!])) }));
    if (entries.length > 0 || clears.length > 0) {
      const res = await callAction(() =>
        bulkRecordMonthlyReadingLevel({ monthStart: monthStartKey, entries, clears })
      );
      if (!res.ok) return false;
      setHadRecord((prev) => {
        const next = new Set(prev);
        for (const entry of entries) next.add(entry.learnerId);
        for (const learnerId of clears) next.delete(learnerId);
        return next;
      });
    }
    markSent();
    return true;
  }, [readOnly, rows, learners, baseline, hadRecord, monthStartKey]);

  const autosave = useAutosave({
    enabled: !readOnly,
    dirty,
    changeToken: rows,
    busy: pending,
    save: quietSave,
  });

  const discard = useCallback(() => {
    setRows(baseline);
  }, [baseline]);

  useImperativeHandle(
    ref,
    () => ({ save: handleSave, persist, discard }),
    [handleSave, persist, discard]
  );

  if (learners.length === 0) {
    return (
      <p className="p-4 text-sm text-muted-foreground">
        No ARAL learners match this filter.
      </p>
    );
  }

  // The second line of a phone row: three scales, or four with English.
  const bandCell = cn(BAND_CELL, includesEnglish ? "col-span-3" : "col-span-4");

  function renderRow(learner: MonthlyReadingLevelGridLearner, rowNumber: number) {
    const row = rows[learner.id] ?? EMPTY_ROW;
    return (
      <TableRow
        key={learner.id}
        className="grid grid-cols-12 items-center px-4 py-2 @[760px]/grid:table-row"
      >
        <TableCell numeric className="p-0 text-left text-sm text-muted-foreground @[760px]/grid:px-2 @[760px]/grid:py-2 @[760px]/grid:text-right">
          {rowNumber}
        </TableCell>
        <TableCell className="col-span-7 min-w-0 p-0 @[760px]/grid:px-2 @[760px]/grid:py-2">
          <span className="flex items-center gap-2.5">
            <LearnerAvatar id={learner.id} fullName={learner.fullName} />
            <span className="font-medium">{learner.listingName}</span>
          </span>
        </TableCell>
        {includesEnglish ? (
          <TableCell className={bandCell}>
            <BandLabel>English</BandLabel>
            <BandSelect
              options={bandWithLegacyValue(profileBand, row.englishProfile, gradeType)}
              value={row.englishProfile}
              legacy={legacyOptionFor(row.englishProfile, gradeType)}
              disabled={readOnly || pending}
              label={`${learner.fullName} — English reading level`}
              onChange={(v) => setField(learner.id, "englishProfile", v)}
            />
          </TableCell>
        ) : null}
        <TableCell className={bandCell}>
          <BandLabel>Filipino</BandLabel>
          <BandSelect
            options={bandWithLegacyValue(profileBand, row.filipinoProfile, gradeType)}
            value={row.filipinoProfile}
            legacy={legacyOptionFor(row.filipinoProfile, gradeType)}
            disabled={readOnly || pending}
            label={`${learner.fullName} — Filipino reading level`}
            onChange={(v) => setField(learner.id, "filipinoProfile", v)}
          />
        </TableCell>
        <TableCell className={bandCell}>
          <BandLabel>Word</BandLabel>
          <BandSelect
            options={WORD_RECOGNITION_BAND}
            value={row.wordRecognitionLevel}
            disabled={readOnly || pending}
            label={`${learner.fullName} — word recognition level`}
            onChange={(v) => setField(learner.id, "wordRecognitionLevel", v)}
          />
        </TableCell>
        <TableCell className={bandCell}>
          <BandLabel>Comp.</BandLabel>
          <BandSelect
            options={READING_COMPREHENSION_BAND}
            value={row.readingComprehensionLevel}
            disabled={readOnly || pending}
            label={`${learner.fullName} — reading comprehension level`}
            onChange={(v) => setField(learner.id, "readingComprehensionLevel", v)}
          />
        </TableCell>
        <TableCell className="order-1 col-span-2 p-0 text-center @[760px]/grid:px-2 @[760px]/grid:py-2">
          <RemarksCell
            value={row.notes}
            disabled={readOnly || pending}
            learnerName={learner.fullName}
            onChange={(v) => setField(learner.id, "notes", v)}
          />
        </TableCell>
        <TableCell className="order-1 col-span-2 p-0 text-center @[760px]/grid:px-2 @[760px]/grid:py-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-11 lg:size-8"
                aria-label={`Actions for ${learner.fullName}`}
              >
                <MoreVertical className="size-4" aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {learnerHrefFor && (
                <DropdownMenuItem asChild>
                  <Link href={learnerHrefFor(learner.id)}>View reading history</Link>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                className="text-destructive"
                disabled={readOnly || pending}
                onSelect={() => clearRow(learner.id)}
              >
                <X className="size-4" aria-hidden />
                Clear row
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </TableCell>
      </TableRow>
    );
  }

  return (
    <>
      {!readOnly ? <AutosaveStatusLine status={autosave.status} className="px-4 py-2" /> : null}
      <TableFloor>
        <div className="overflow-x-auto @container/grid">
          {/* Narrower than 760px each learner is two lines: the name, then the
              scales side by side, each under its own label. */}
          <Table className={STACKED_TABLE}>
            <TableHeader>
              <TableRow>
                <TableHead numeric className="w-10 px-2">#</TableHead>
                <TableHead className="px-2">Learner</TableHead>
                {includesEnglish ? <ScaleHead title="English" sub="Reading Level" /> : null}
                <ScaleHead title="Filipino" sub="Reading Level" />
                <ScaleHead title="Word Recognition" sub="Level" />
                <ScaleHead title="Reading Comprehension" sub="Level" />
                <TableHead className="w-16 px-2 text-center">Remarks</TableHead>
                <TableHead className="w-12 px-2 text-center">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {learners.map((learner, index) =>
                renderRow(learner, indexOffset + index + 1)
              )}
            </TableBody>
          </Table>
        </div>
      </TableFloor>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border/60 p-4 text-xs text-muted-foreground">
        <span className="rounded-full bg-muted px-2.5 py-1 font-medium text-foreground">
          {learners.length} learner{learners.length === 1 ? "" : "s"} on this page
        </span>
        <span>
          Completed:{" "}
          <span className="font-semibold tabular-nums text-success-600 dark:text-success-400">
            {progress.completed}
          </span>
        </span>
        <span>
          Partial:{" "}
          <span className="font-semibold tabular-nums text-warning-600 dark:text-warning-400">
            {progress.partial}
          </span>
        </span>
        <span>
          Not assessed:{" "}
          <span className="font-semibold tabular-nums text-foreground">
            {progress.notAssessed}
          </span>
        </span>
      </div>
    </>
  );
});

/** Names the scale above its picker, where the column headings are not shown. */
function BandLabel({ children }: { children: string }) {
  return (
    <span
      aria-hidden
      className="mb-1 block text-center text-2xs font-medium text-muted-foreground @[760px]/grid:hidden"
    >
      {children}
    </span>
  );
}

function ScaleHead({ title, sub }: { title: string; sub: string }) {
  return (
    <TableHead className="whitespace-normal px-1 text-center leading-tight">
      <span className="block">{title}</span>
      <span className="block font-normal normal-case tracking-normal text-muted-foreground">
        {sub}
      </span>
    </TableHead>
  );
}

/**
 * A compact colour-coded band picker. The face is the short code so five scales
 * fit one row; the list carries the full DepEd descriptor.
 *
 * This was a transparent native `<select>` layered over the badge. That rendered
 * as the platform's own list — square, unthemed, ignoring the band tints entirely
 * — which is what made this grid look unlike the rest of the app. It is now a
 * popover listbox styled like the weekly-attendance picker.
 *
 * The native control's real advantage was keyboard entry, and a teacher fills
 * this grid a hundred cells at a time, so that is reimplemented rather than lost:
 * Up/Down move, Home/End jump, Enter/Space commit, Escape closes, and typing a
 * letter jumps to the next option starting with it. `role="listbox"` with
 * `aria-selected` on every option is what keeps a screen reader hearing a select.
 */
export function BandSelect({
  options,
  value,
  disabled,
  label,
  onChange,
  legacy,
}: {
  options: BandOption[];
  value: string;
  disabled?: boolean;
  label: string;
  onChange: (value: string) => void;
  /** Stored value this scale no longer offers: shown on the face, flagged, not in the list. */
  legacy?: BandOption | null;
}) {
  const [open, setOpen] = useState(false);
  const hintId = useId();
  const listId = useId();
  const listRef = useRef<HTMLUListElement>(null);
  const selected = options.find((o) => o.value === value) ?? legacy ?? undefined;
  // "Not assessed" is a real entry in the list, not a placeholder, so clearing a
  // cell is reachable by the same keys as setting one.
  const entries: { value: string; code: string; label: string; tone: string }[] = [
    { value: "", code: "—", label: "Not assessed", tone: TONE_EMPTY },
    ...options,
  ];
  const selectedIndex = Math.max(
    0,
    entries.findIndex((e) => e.value === value)
  );
  const [active, setActive] = useState(selectedIndex);

  // Reopening lands on the current value rather than wherever the last visit
  // left the cursor. Adjusted during render (React docs "adjusting state when
  // a prop changes" pattern) rather than an effect.
  const [prevActiveKey, setPrevActiveKey] = useState({ open, selectedIndex });
  if (prevActiveKey.open !== open || prevActiveKey.selectedIndex !== selectedIndex) {
    setPrevActiveKey({ open, selectedIndex });
    if (open) setActive(selectedIndex);
  }

  useEffect(() => {
    if (!open) return;
    document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [open, active, listId]);

  function commit(next: string) {
    onChange(next);
    setOpen(false);
  }

  function onKeyDown(e: ReactKeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => {
        const step = e.key === "ArrowDown" ? 1 : -1;
        return (i + step + entries.length) % entries.length;
      });
      return;
    }
    if (e.key === "Home") {
      e.preventDefault();
      setActive(0);
      return;
    }
    if (e.key === "End") {
      e.preventDefault();
      setActive(entries.length - 1);
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      commit(entries[active]?.value ?? "");
      return;
    }
    if (e.key.length === 1 && /[a-z0-9]/i.test(e.key)) {
      // Typeahead over the code then the label, matching what a native select
      // does with the option text. The search starts one past the cursor and
      // wraps, so pressing the same letter twice steps through the matches.
      const key = e.key.toLowerCase();
      const from = active + 1;
      const hit = entries
        .map((_, i) => (from + i) % entries.length)
        .find((i) => {
          const entry = entries[i];
          return (
            entry.code.toLowerCase().startsWith(key) ||
            entry.label.toLowerCase().startsWith(key)
          );
        });
      if (hit !== undefined) setActive(hit);
    }
  }

  return (
    <>
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          aria-label={legacy ? `${label} — needs update` : `${label}: ${selected ? selected.label : "Not assessed"}`}
          aria-describedby={legacy ? hintId : undefined}
          aria-haspopup="listbox"
          aria-expanded={open}
          title={selected ? `${selected.code} — ${selected.label}` : "Not assessed"}
          className={cn(
            "flex h-11 w-full min-w-[3.75rem] items-center justify-center gap-1 rounded-md border px-1.5 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60 lg:h-8",
            selected ? selected.tone : TONE_EMPTY
          )}
        >
          <span aria-hidden className="tabular-nums">
            {selected ? selected.code : "—"}
          </span>
          <ChevronDown aria-hidden className="size-3 shrink-0 opacity-60" />
        </Button>
      </PopoverTrigger>
      {/* Focus goes to the listbox itself so aria-activedescendant is read from
          the focused element; keydown still bubbles to this handler. */}
      <PopoverContent
        align="start"
        className="w-64 p-1"
        onKeyDown={onKeyDown}
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          listRef.current?.focus();
        }}
      >
        <ul
          ref={listRef}
          role="listbox"
          tabIndex={-1}
          aria-label={label}
          aria-activedescendant={`${listId}-${active}`}
          className="max-h-72 overflow-y-auto focus:outline-none"
        >
          {entries.map((entry, i) => (
            <li
              key={entry.value || "none"}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={entry.value === value}
              onClick={() => commit(entry.value)}
              onMouseEnter={() => setActive(i)}
              className={cn(
                "flex cursor-pointer items-center gap-2.5 rounded-sm px-2 py-1.5 text-sm",
                i === active && "bg-accent"
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "flex h-6 min-w-[2rem] shrink-0 items-center justify-center rounded-full border px-1 text-xs font-bold tabular-nums",
                  entry.tone
                )}
              >
                {entry.code}
              </span>
              <span className="min-w-0 flex-1">{entry.label}</span>
              {entry.value === value && (
                <Check aria-hidden className="size-4 shrink-0 opacity-70" />
              )}
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
    {legacy ? (
      <p
        id={hintId}
        className="mt-1 text-center text-xs font-medium leading-tight text-warning-800 dark:text-warning-300"
      >
        Needs update
        <span className="block font-normal">Choose Developing or Transitioning</span>
      </p>
    ) : null}
    </>
  );
}

/**
 * Remarks behind a popover rather than an always-open input. Five band columns
 * plus a free-text field does not fit a readable row width, and a remark is the
 * exception here, not the rule — so the trigger tints when one exists and the
 * textarea comes to the teacher who wants it.
 */
function RemarksCell({
  value,
  disabled,
  learnerName,
  onChange,
}: {
  value: string;
  disabled?: boolean;
  learnerName: string;
  onChange: (value: string) => void;
}) {
  const filled = value.trim().length > 0;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon"
          disabled={disabled}
          title={filled ? value : `Add remarks for ${learnerName}`}
          aria-label={
            filled
              ? `Edit remarks for ${learnerName}`
              : `Add remarks for ${learnerName}`
          }
          className={cn(
            "mx-auto size-11 lg:size-8",
            filled &&
              "border-aral-300 bg-aral-50 text-aral-700 hover:bg-aral-100 dark:border-aral-800 dark:bg-aral-950 dark:text-aral-300"
          )}
        >
          <MessageSquare className="size-4" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 space-y-2">
        <p className="text-sm font-medium">Remarks — {learnerName}</p>
        <Textarea
          value={value}
          maxLength={1000}
          rows={4}
          disabled={disabled}
          placeholder="Optional notes on this month's assessment"
          onChange={(e) => onChange(e.target.value)}
          aria-label={`Remarks for ${learnerName}`}
        />
        <p className="text-xs text-muted-foreground">
          {value.trim().length}/1000 · saved with the assessment
        </p>
      </PopoverContent>
    </Popover>
  );
}
