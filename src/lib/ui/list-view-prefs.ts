/**
 * Per-list view choices a person makes in a list's toolbar: rows per page,
 * hidden columns and row density (owner decision 2026-11-27). They live in this module's
 * memory only, so a hard refresh (a new page load) or a new sign-in
 * (`resetListViewPrefs`) starts every list over at its defaults, while moving
 * between pages inside the app keeps them.
 *
 * Pure apart from that memory, so the server can import `parsePageSize`. The
 * server never writes the memory: only event handlers in the browser do.
 */

/** The rows-per-page choices every list offers, besides its own default. */
export const PAGE_SIZE_OPTIONS = [10, 50, 100] as const;

/** A list's rows-per-page menu: its default plus the shared choices, ascending. */
export function pageSizeOptions(defaultSize: number): number[] {
  return [...new Set([defaultSize, ...PAGE_SIZE_OPTIONS])].sort((a, b) => a - b);
}

/** The URL param that carries a rows-per-page choice. */
export const PAGE_SIZE_PARAM = "size";

/**
 * `?size=` as an allow-listed page size. The default itself needs no param;
 * anything outside the menu falls back to it.
 */
export function parsePageSize(raw: string | string[] | undefined, fallback: number): number {
  const value = Number.parseInt(Array.isArray(raw) ? (raw[0] ?? "") : (raw ?? ""), 10);
  return (PAGE_SIZE_OPTIONS as readonly number[]).includes(value) ? value : fallback;
}

/** How much space a list's table puts between rows. */
/** Two settings only (owner decision 2026-11-27): one click switches between them. */
export type ListDensity = "compact" | "default";

export type ListViewPrefs = { pageSize?: number; hidden: readonly string[]; density?: ListDensity };

const EMPTY: ListViewPrefs = { hidden: [] };
let prefs = new Map<string, ListViewPrefs>();
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function subscribeListViewPrefs(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getListViewPrefs(list: string): ListViewPrefs {
  return prefs.get(list) ?? EMPTY;
}

export function serverListViewPrefs(): ListViewPrefs {
  return EMPTY;
}

export function setListPageSize(list: string, pageSize: number): void {
  prefs = new Map(prefs).set(list, { ...getListViewPrefs(list), pageSize });
  emit();
}

export function setListDensity(list: string, density: ListDensity): void {
  prefs = new Map(prefs).set(list, { ...getListViewPrefs(list), density });
  emit();
}

export function toggleListColumn(list: string, column: string): void {
  const current = getListViewPrefs(list);
  const hidden = current.hidden.includes(column)
    ? current.hidden.filter((c) => c !== column)
    : [...current.hidden, column];
  prefs = new Map(prefs).set(list, { ...current, hidden });
  emit();
}

/** Call on a fresh sign-in, so every list starts at its defaults again. */
export function resetListViewPrefs(): void {
  prefs = new Map();
  emit();
}
