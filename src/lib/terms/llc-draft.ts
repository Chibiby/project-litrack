/**
 * LLC drafts kept on this device (owner 2026-12-12): a refresh, a lost
 * connection or a closed tab must not lose what the teacher entered. Every
 * change is written to localStorage; a successful save removes it. Plain
 * browser code, no React.
 */

const PREFIX = "litrack:llc-draft:v1:";

export type LlcReportDraft = { percents: Record<string, number> };
export type LlcFeedbackDraft = { hardest: string; practices: string };

export function reportDraftKey(termSubjectId: string, sectionId: string, term: string): string {
  return `${PREFIX}report:${termSubjectId}:${sectionId}:${term}`;
}

export function feedbackDraftKey(termSubjectId: string, term: string): string {
  return `${PREFIX}feedback:${termSubjectId}:${term}`;
}

// Draft change counter for `useSyncExternalStore`: 0 on the server, so the
// first render matches the HTML; bumped on every write, clear, and change in
// another tab.
let version = 1;
const listeners = new Set<() => void>();
function bump() {
  version += 1;
  for (const l of listeners) l();
}

export function subscribeDrafts(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key.startsWith(PREFIX)) bump();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export const draftsVersion = () => version;
export const draftsServerVersion = () => 0;

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    // Private mode or blocked storage: drafts are a convenience, never required.
    return null;
  }
}

export function readDraft<T>(key: string): T | null {
  const raw = storage()?.getItem(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function writeDraft(key: string, value: unknown): void {
  try {
    storage()?.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full: keep working without the draft.
  }
  bump();
}

export function clearDraft(key: string): void {
  try {
    storage()?.removeItem(key);
  } catch {
    // Nothing to do.
  }
  bump();
}

/** A report draft's percents, keeping only whole numbers 0 to 100. */
export function readReportDraft(key: string): Record<string, number> | null {
  const draft = readDraft<LlcReportDraft>(key);
  if (!draft || typeof draft.percents !== "object" || draft.percents === null) return null;
  const out: Record<string, number> = {};
  for (const [label, value] of Object.entries(draft.percents)) {
    if (Number.isInteger(value) && value >= 0 && value <= 100) out[label] = value;
  }
  return out;
}

export function readFeedbackDraft(key: string): LlcFeedbackDraft | null {
  const draft = readDraft<LlcFeedbackDraft>(key);
  if (!draft || typeof draft.hardest !== "string" || typeof draft.practices !== "string") return null;
  return { hardest: draft.hardest, practices: draft.practices };
}
