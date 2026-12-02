/**
 * How a facet's tables are split into parts that stream one after another
 * (`SummaryFacetResults`). Drawing every table at once was the slow step of a
 * summary page (13 tables, ~2 MB, for Learners), so the first part is small
 * and reaches the browser first; the rest follow in the background.
 *
 * Returns `[start, end)` index ranges over the sections, in order. Up to
 * three tables stay one part; otherwise the first two tables are part 1 and
 * the rest are split as evenly as possible into at most three more parts of
 * about four tables each.
 */
const FIRST_PART = 2;
const LATER_PART_SIZE = 4;
const MAX_LATER_PARTS = 3;

export function partitionSections(count: number): [number, number][] {
  if (count <= 0) return [];
  if (count <= FIRST_PART + 1) return [[0, count]];
  const rest = count - FIRST_PART;
  const parts = Math.min(MAX_LATER_PARTS, Math.ceil(rest / LATER_PART_SIZE));
  const out: [number, number][] = [[0, FIRST_PART]];
  let start = FIRST_PART;
  for (let i = 0; i < parts; i++) {
    const size = Math.ceil((count - start) / (parts - i));
    out.push([start, start + size]);
    start += size;
  }
  return out;
}
