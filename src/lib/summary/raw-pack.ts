/**
 * Compact storage form for a facet's division raw rows.
 *
 * The raw entry holds every school's rows, and as plain objects each row
 * repeats its keys and long ids: the learners facet came to ~9.8 MB of JSON,
 * over the Data Cache's 2 MB per-entry limit (the dev server refuses to store
 * it; the KV handler in production stores it, but every page read then pulls
 * and parses ~10 MB). Packed, the keys are written once and every column whose
 * values are all strings or null becomes indices into that column's own list
 * of distinct strings.
 *
 * Pure and lossless for JSON-safe rows: `unpackRows(JSON round trip of
 * packRows(rows))` equals `rows`, order included. Rows whose key sets differ
 * are stored as they are.
 */

type Row = Record<string, unknown>;

/** A string-or-null column: 0 is null, k is `dict[k - 1]`. */
type DictColumn = { dict: string[]; idx: number[] };
type RawColumn = { values: unknown[] };

export type PackedRows =
  | { form: "rows"; rows: Row[] }
  | { form: "columns"; length: number; keys: string[]; columns: (DictColumn | RawColumn)[] };

function sameKeys(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((k, i) => k === b[i]);
}

export function packRows<T>(rows: readonly T[]): PackedRows {
  const list = rows as readonly Row[];
  const keys = list.length > 0 ? Object.keys(list[0]!) : [];
  if (!list.every((r) => sameKeys(Object.keys(r), keys))) {
    return { form: "rows", rows: [...list] };
  }
  const columns = keys.map((key): DictColumn | RawColumn => {
    const values = list.map((r) => r[key]);
    if (!values.every((v) => v === null || typeof v === "string")) return { values };
    const dict: string[] = [];
    const at = new Map<string, number>();
    const idx = values.map((v) => {
      if (v === null) return 0;
      const s = v as string;
      let i = at.get(s);
      if (i === undefined) {
        dict.push(s);
        i = dict.length;
        at.set(s, i);
      }
      return i;
    });
    return { dict, idx };
  });
  return { form: "columns", length: list.length, keys, columns };
}

export function unpackRows<T>(packed: PackedRows): T[] {
  if (packed.form === "rows") return packed.rows as T[];
  const out: Row[] = Array.from({ length: packed.length }, () => ({}));
  packed.keys.forEach((key, c) => {
    const col = packed.columns[c]!;
    if ("dict" in col) {
      for (let i = 0; i < packed.length; i++) {
        const k = col.idx[i]!;
        out[i]![key] = k === 0 ? null : col.dict[k - 1];
      }
    } else {
      for (let i = 0; i < packed.length; i++) out[i]![key] = col.values[i];
    }
  });
  return out as T[];
}
