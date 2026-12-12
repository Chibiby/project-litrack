/**
 * LLC drafts kept on this device (owner 2026-12-12): a refresh, a lost
 * connection or a closed tab must not lose what the teacher entered. Every
 * change is written to localStorage; a successful save removes it. Plain
 * browser code, no React.
 */

const PREFIX = "litrack:llc-draft:v1:";

/** An unsent LLC entry: the percents and the two feedback answers. */
export type LlcEntryDraft = {
  percents: Record<string, number>;
  hardest: string;
  practices: string;
};

/** One draft per subject and term, like the entry itself. */
export function entryDraftKey(termSubjectId: string, term: string): string {
  return `${PREFIX}entry:${termSubjectId}:${term}`;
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

/** An entry draft, keeping only whole-number percents 0 to 100 and string answers. */
export function readEntryDraft(key: string): LlcEntryDraft | null {
  const draft = readDraft<Partial<LlcEntryDraft>>(key);
  if (!draft || typeof draft !== "object") return null;
  const percents: Record<string, number> = {};
  if (typeof draft.percents === "object" && draft.percents !== null) {
    for (const [label, value] of Object.entries(draft.percents)) {
      if (Number.isInteger(value) && value >= 0 && value <= 100) percents[label] = value;
    }
  }
  return {
    percents,
    hardest: typeof draft.hardest === "string" ? draft.hardest : "",
    practices: typeof draft.practices === "string" ? draft.practices : "",
  };
}
