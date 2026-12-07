import type { XAxisTickContentProps } from "recharts";

/** Narrower than this per column, grade labels shorten to "K" / "G3". */
const SHORT_LABEL_COLUMN_PX = 56;

/** "Kinder" → "K", "Grade 3" → "G3"; anything else is left as it is. */
export function shortCategoryLabel(value: string): string {
  return value.replace(/^Kinder(garten)?$/i, "K").replace(/^Grade\s+(\d+)$/i, "G$1");
}

/**
 * A category label under a bar chart. When the column above it is empty, it
 * also draws a short muted bar on the baseline and a "0", so the category
 * reads as counted and empty rather than left out (owner 2026-12-07). Narrow
 * columns (a phone, or many grades) get short labels so neighbours never run
 * together.
 */
export function ZeroAwareTick({
  x,
  y,
  payload,
  width,
  visibleTicksCount,
  isZero,
  fill,
}: Pick<XAxisTickContentProps, "x" | "y" | "payload" | "width" | "visibleTicksCount"> & {
  isZero: boolean;
  fill: string;
}) {
  const value = String(payload?.value ?? "");
  const column =
    Number(width) > 0 && Number(visibleTicksCount) > 0
      ? Number(width) / Number(visibleTicksCount)
      : Infinity;
  const label = column < SHORT_LABEL_COLUMN_PX ? shortCategoryLabel(value) : value;
  return (
    <g transform={`translate(${x},${y})`}>
      {isZero ? (
        <>
          <rect x={-12} y={-7} width={24} height={3} rx={1.5} fill="hsl(var(--muted-foreground) / 0.45)" />
          <text y={-12} textAnchor="middle" fontSize={11} fontWeight={600} fill="hsl(var(--muted-foreground))">
            0
          </text>
        </>
      ) : null}
      <text dy="0.71em" textAnchor="middle" fontSize={11} fill={fill}>
        {label}
      </text>
    </g>
  );
}
