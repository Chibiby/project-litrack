"use client";

import { useEffect, useLayoutEffect, useState, useSyncExternalStore, type ReactElement, type ReactNode } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  LabelList,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  Legend,
  Rectangle,
  type BarShapeProps,
  type XAxisTickContentProps,
} from "recharts";
import { ZeroAwareTick } from "@/components/dashboard/zero-aware-tick";
import { afterIntroHold, shouldPlayChartIntro } from "@/components/ui/count-up";
import type { SectionStackRow } from "@/lib/school-head/school-stats";

type Point = { name?: string; date?: string; value: number };

export type StackedPoint = { name: string; [series: string]: string | number };
export type StackedSeries = { key: string; label: string; color: string };

const AXIS_TICK = { fill: "hsl(var(--muted-foreground))" };

/** Gap between one bar's start and the next one's in the intro. */
const BAR_STEP_MS = 110;
/* Line and pie intro timing lives in globals.css (.chart-line-intro, .chart-pie-intro). */

type ChartIntro = { attach: (node: HTMLDivElement | null) => void; intro: boolean };

/**
 * The chart intro (owner decision 2026-11-27): on a refresh or a new sign-in,
 * bars grow one by one and lines draw one after another, slower than the
 * usual redraw. It waits until the chart is on screen, so a chart further
 * down the page plays when it is scrolled to. Other visits draw as before.
 *
 * The chart itself mounts at once, its intro held still by CSS
 * (`[data-chart-intro="wait"]` in globals.css); the start only flips that
 * attribute. Mounting it at its turn instead built every chart in one long
 * render just as the cards faded in, which froze the fades and the count-ups.
 */
function useChartIntro(): ChartIntro {
  const [intro] = useState(shouldPlayChartIntro);
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!intro || !node) return;
    // Set on the element, not through state: re-rendering the chart is the
    // very work this avoids at the moment the cards appear.
    const play = () => {
      node.setAttribute("data-chart-intro", "play");
    };
    if (typeof IntersectionObserver === "undefined") {
      play();
      return;
    }
    // The greeting plays first; the chart waits for its hold (`holdIntros`).
    let cancelHold = () => undefined as void;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          cancelHold = afterIntroHold(play, 3);
        }
      },
      { threshold: 0.35 },
    );
    io.observe(node);
    return () => {
      io.disconnect();
      cancelHold();
    };
  }, [intro, node]);
  return { attach: setNode, intro };
}

/**
 * Outside the first-load intro a chart draws at once. Recharts would
 * otherwise replay its own animation whenever the data prop is a new array,
 * which every server re-render (a page click in the list below) sends.
 */
const NO_ANIMATION = { isAnimationActive: false } as const;

/**
 * Shape components by delay and direction. Each must keep one identity: a new
 * function per render is a new component type, so React would remount every
 * bar (and replay its CSS intro) whenever the chart re-renders, for example
 * when its width changes because a side panel opened.
 */
const introBars = new Map<string, (props: BarShapeProps) => ReactElement>();

/** A bar shape that grows from its baseline, `delay` ms plus one step per bar. */
function introBar(delay: number, horizontal = false) {
  const key = `${delay}:${horizontal ? "x" : "y"}`;
  const cached = introBars.get(key);
  if (cached) return cached;
  function IntroBar(props: BarShapeProps) {
    return (
      <g
        className={horizontal ? "chart-bar-intro-x" : "chart-bar-intro"}
        style={{ animationDelay: `${delay + (props.index ?? 0) * BAR_STEP_MS}ms` }}
      >
        <Rectangle {...props} />
      </g>
    );
  }
  introBars.set(key, IntroBar);
  return IntroBar;
}

/** Holds the chart's intro still until it is on screen and its turn comes. */
function IntroBox({ attach, intro, children }: { attach: ChartIntro["attach"]; intro: boolean; children: ReactNode }) {
  return (
    <div ref={attach} className="h-full w-full" data-chart-intro={intro ? "wait" : undefined}>
      {children}
    </div>
  );
}

/**
 * Vertical bars split into stacked series, with a legend under the plot.
 * Meant for short category labels (grade codes); they stay flat.
 */
export function StackedBarChart({
  data,
  series,
  height = 240,
}: {
  data: StackedPoint[];
  series: StackedSeries[];
  /** Pixels, or "100%" to fill a parent with a definite height. */
  height?: number | string;
}) {
  const last = series.length - 1;
  const intro = useChartIntro();
  // A column whose series add up to 0 still gets a marker at the baseline, so
  // a grade with no learners reads as "0", not as a missing grade.
  const zero = new Set(
    data
      .filter((d) => series.every((s) => !Number(d[s.key])))
      .map((d) => d.name),
  );
  return (
    <div className="w-full" style={{ height }}>
      <IntroBox attach={intro.attach} intro={intro.intro}>
      <ResponsiveContainer
        width="100%"
        height="100%"
        debounce={CHART_RESIZE_DEBOUNCE_MS}
      >
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="hsl(var(--border))"
          />
          <XAxis
            dataKey="name"
            interval={0}
            tickLine={false}
            axisLine={false}
            tick={(props: XAxisTickContentProps) => (
              <ZeroAwareTick {...props} isZero={zero.has(String(props.payload?.value))} fill={AXIS_TICK.fill} />
            )}
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            width={40}
            // All zero would leave one "0" tick; keep a scale to read against.
            domain={[0, (max: number) => Math.max(max, 4)]}
            tick={{ ...AXIS_TICK, fontSize: 11 }}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            cursor={{ fill: "hsl(var(--muted) / 0.4)" }}
          />
          <Legend
            iconType="square"
            iconSize={14}
            wrapperStyle={{ fontSize: 14, fontWeight: 500, paddingTop: 10 }}
            formatter={(value: string) => (
              <span style={{ color: "hsl(var(--foreground))" }}>
                {value}
              </span>
            )}
          />
          {series.map((s, i) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              name={s.label}
              stackId="stack"
              fill={s.color}
              maxBarSize={48}
              radius={i === last ? [6, 6, 0, 0] : [0, 0, 0, 0]}
              // Column by column: each column's lower part, then the part stacked on it.
              {...(intro.intro ? { isAnimationActive: false, shape: introBar(i * 260) } : NO_ANIMATION)}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
      </IntroBox>
    </div>
  );
}

/** Neighbouring shades differ enough to tell two sections of one grade apart. */
/** Dark at the base, each section above it lighter (owner 2026-12-02). */
const SECTION_SHADES = [
  "hsl(226 71% 32%)",
  "hsl(224 76% 44%)",
  "hsl(221 83% 54%)",
  "hsl(217 91% 64%)",
  "hsl(214 94% 74%)",
  "hsl(212 96% 84%)",
] as const;

const sectionSegments = new Map<string, (props: BarShapeProps) => ReactElement>();

/**
 * One section's segment. The rounded top goes on whichever segment is highest
 * in its own column, which is a different series from grade to grade.
 */
function sectionSegment(index: number, introDelay: number | null) {
  const key = `${index}:${introDelay ?? "-"}`;
  const cached = sectionSegments.get(key);
  if (cached) return cached;
  function SectionSegment(props: BarShapeProps) {
    const row = props.payload as SectionStackRow | undefined;
    const rect = <Rectangle {...props} radius={row?.top === index ? [6, 6, 0, 0] : 0} />;
    if (introDelay === null) return rect;
    return (
      <g className="chart-bar-intro" style={{ animationDelay: `${introDelay + (props.index ?? 0) * BAR_STEP_MS}ms` }}>
        {rect}
      </g>
    );
  }
  sectionSegments.set(key, SectionSegment);
  return SectionSegment;
}

/**
 * Learners per grade, each column stacked by section in shades of blue.
 * Sections differ from grade to grade, so there is no legend: hovering a
 * segment names its section and count.
 */
export function SectionStackedBarChart({
  rows,
  seriesCount,
  height = 264,
}: {
  rows: SectionStackRow[];
  seriesCount: number;
  height?: number;
}) {
  const intro = useChartIntro();
  return (
    <div className="w-full" style={{ height }}>
      <IntroBox attach={intro.attach} intro={intro.intro}>
      <ResponsiveContainer width="100%" height="100%" debounce={CHART_RESIZE_DEBOUNCE_MS}>
        <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
          <XAxis
            dataKey="name"
            interval={0}
            tickLine={false}
            axisLine={false}
            tick={{ ...AXIS_TICK, fontSize: 11 }}
            tickFormatter={shortGradeLabel}
          />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={40} tick={{ ...AXIS_TICK, fontSize: 11 }} />
          <Tooltip
            shared={false}
            cursor={{ fill: "hsl(var(--muted) / 0.4)" }}
            content={({ active, payload }) => {
              const entry = payload?.[0];
              if (!active || !entry) return null;
              const row = entry.payload as SectionStackRow;
              const index = Number(String(entry.name).slice(1));
              const section = row.sectionNames[index];
              if (section === undefined) return null;
              return (
                <div style={tooltipStyle} className="px-3 py-2 shadow-md">
                  <p className="font-medium">{row.name} · {section}</p>
                  <p className="tabular-nums">
                    {(row.values[index] ?? 0).toLocaleString("en-US")} learners
                    <span className="text-muted-foreground"> of {row.total.toLocaleString("en-US")}</span>
                  </p>
                </div>
              );
            }}
          />
          {Array.from({ length: seriesCount }, (_, i) => (
            <Bar
              key={i}
              dataKey={(row: SectionStackRow) => row.values[i] ?? 0}
              name={`s${i}`}
              stackId="sections"
              fill={SECTION_SHADES[i % SECTION_SHADES.length]}
              maxBarSize={48}
              isAnimationActive={false}
              shape={sectionSegment(i, intro.intro ? i * 260 : null)}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
      </IntroBox>
    </div>
  );
}

/**
 * Charts redraw only after their box stops resizing. Without this, a sidebar
 * toggle redrew every chart mid-slide and froze the rail's width animation.
 * Longer than the rail's slide (200ms, globals.css .sidebar-rail-motion).
 */
const CHART_RESIZE_DEBOUNCE_MS = 600;

const tooltipStyle = {
  borderRadius: 8,
  border: "1px solid hsl(var(--border))",
  fontSize: 12,
  // Themed, so the box is not a white card in dark mode.
  backgroundColor: "hsl(var(--popover))",
  color: "hsl(var(--popover-foreground))",
};

const PHONE_QUERY = "(max-width: 639px)";

function subscribePhone(onChange: () => void): () => void {
  const mql = window.matchMedia(PHONE_QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

/** True below `sm`. The server snapshot is false, so tablet and desktop never change. */
function useIsPhone(): boolean {
  return useSyncExternalStore(
    subscribePhone,
    () => window.matchMedia(PHONE_QUERY).matches,
    () => false,
  );
}

/** Tracks an element's content width; 0 until the first measurement. */
function useElementWidth(): [(node: HTMLDivElement | null) => void, number] {
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  const [value, setValue] = useState(0);
  useLayoutEffect(() => {
    if (!node) return;
    const observer = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w) setValue(w);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);
  return [setNode, value];
}

/** Narrow-chart category label: long reading-level names clipped so angled ticks stay inside the card. */
function clipTick(label: string): string {
  return label.length > 12 ? `${label.slice(0, 11)}…` : label;
}

const HORIZONTAL_ROW_HEIGHT = 40;
const HORIZONTAL_CHART_PADDING = 32;
const LABEL_COL_MIN = 110;
const LABEL_COL_MAX = 200;
/** Rough advance width of one character at the 12px tick size, for wrapping the label column. */
const LABEL_CHAR_PX = 6.4;

/** Greedily wraps `label` onto lines no wider than `maxCharsPerLine`, capped at 3 lines. */
function wrapChartLabel(label: string, maxCharsPerLine: number): string[] {
  const words = label.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > maxCharsPerLine && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines.slice(0, 3) : [label];
}

/** Recharts clones this with `x`/`y`/`payload`, keeping the `labelColWidth` already on the element. */
function CategoryAxisTick(props: {
  x?: number;
  y?: number;
  payload?: { value: string };
  labelColWidth: number;
}) {
  const { x = 0, y = 0, payload, labelColWidth } = props;
  const maxChars = Math.max(8, Math.floor((labelColWidth - 8) / LABEL_CHAR_PX));
  const lines = wrapChartLabel(String(payload?.value ?? ""), maxChars);
  const lineHeight = 14;
  const firstDy = -((lines.length - 1) * lineHeight) / 2 + 4;
  return (
    <text
      x={x}
      y={y}
      textAnchor="end"
      fontSize={12}
      fill="hsl(var(--muted-foreground))"
    >
      {lines.map((line, i) => (
        <tspan key={i} x={x} dy={i === 0 ? firstDy : lineHeight}>
          {line}
        </tspan>
      ))}
    </text>
  );
}

export function DashboardBarChart({
  data,
  color = "hsl(var(--primary))",
  height = 220,
  horizontal = false,
}: {
  data: Point[];
  color?: string;
  height?: number;
  /**
   * Categories on the y-axis with full (wrapped) labels and values on the
   * x-axis — for a single-choice distribution, where a handful of long
   * reading-level names never fit as angled x-axis ticks. Height then scales
   * with the number of bars instead of using `height`.
   */
  horizontal?: boolean;
}) {
  const keyed = data.map((d) => ({
    label: d.name ?? d.date ?? "",
    value: d.value,
  }));
  const isPhone = useIsPhone();
  const [widthRef, width] = useElementWidth();
  const intro = useChartIntro();

  if (horizontal) {
    const labelColWidth = Math.min(
      LABEL_COL_MAX,
      Math.max(
        LABEL_COL_MIN,
        width > 0 ? Math.round(width * 0.4) : LABEL_COL_MIN,
      ),
    );
    const chartHeight =
      keyed.length * HORIZONTAL_ROW_HEIGHT + HORIZONTAL_CHART_PADDING;
    return (
      <div ref={widthRef} className="w-full" style={{ height: chartHeight }}>
        <IntroBox attach={intro.attach} intro={intro.intro}>
        <ResponsiveContainer
          width="100%"
          height="100%"
          debounce={CHART_RESIZE_DEBOUNCE_MS}
        >
          <BarChart
            data={keyed}
            layout="vertical"
            margin={{ top: 8, right: 24, left: 8, bottom: 8 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              horizontal={false}
              stroke="hsl(var(--border))"
            />
            <XAxis
              type="number"
              allowDecimals={false}
              tick={{ fontSize: 12 }}
            />
            <YAxis
              type="category"
              dataKey="label"
              width={labelColWidth}
              interval={0}
              axisLine={false}
              tickLine={false}
              tick={<CategoryAxisTick labelColWidth={labelColWidth} />}
            />
            <Tooltip contentStyle={tooltipStyle} />
            <Bar
              dataKey="value"
              fill={color}
              radius={[0, 6, 6, 0]}
              maxBarSize={28}
              {...(intro.intro ? { isAnimationActive: false, shape: introBar(0, true) } : NO_ANIMATION)}
            />
          </BarChart>
        </ResponsiveContainer>
        </IntroBox>
      </div>
    );
  }

  // Short labels (grade codes like "G10") fit flat; only long names angle.
  const angled =
    keyed.length > 4 && keyed.some((d) => String(d.label).length > 4);
  // At -25° the long reading-level names run off the card's left edge and
  // into each other whenever a bar gets little width: on phones, and in the
  // half-width desktop cards. Steeper, clipped and given more room instead.
  const steepTicks =
    angled && (isPhone || (width > 0 && width / keyed.length < 90));

  return (
    <div
      ref={widthRef}
      className="w-full"
      style={{ height: steepTicks ? height + 24 : height }}
    >
      <IntroBox attach={intro.attach} intro={intro.intro}>
      <ResponsiveContainer
        width="100%"
        height="100%"
        debounce={CHART_RESIZE_DEBOUNCE_MS}
      >
        <BarChart
          data={keyed}
          margin={{ top: 8, right: 8, left: steepTicks ? 12 : 0, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="hsl(var(--border))"
          />
          <XAxis
            dataKey="label"
            tick={{
              fontSize: steepTicks ? 10 : 11,
              fill: "hsl(var(--muted-foreground))",
            }}
            tickLine={false}
            axisLine={false}
            interval={0}
            angle={steepTicks ? -50 : angled ? -25 : 0}
            textAnchor={angled ? "end" : "middle"}
            height={steepTicks ? 80 : angled ? 56 : 30}
            tickFormatter={steepTicks ? clipTick : undefined}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
            tickLine={false}
            axisLine={false}
            width={40}
          />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar
            dataKey="value"
            fill={color}
            radius={[6, 6, 0, 0]}
            maxBarSize={48}
            {...(intro.intro ? { isAnimationActive: false, shape: introBar(0) } : NO_ANIMATION)}
          />
        </BarChart>
      </ResponsiveContainer>
      </IntroBox>
    </div>
  );
}

/**
 * Learners per grade level for the teacher dashboard.
 *
 * Differs from DashboardBarChart in three ways the approved design calls for:
 * the value sits above each bar so the figure is readable without hovering
 * (which a touch user cannot do at all), the axis is violet to key the chart to
 * the ARAL accent, and zero-value grades still render their label so the
 * distribution reads against the school's whole grade ladder.
 */
/** Phone-width axis label: "Grade 3" → "G3", "Kinder" → "K"; anything else unchanged. */
export function shortGradeLabel(label: string): string {
  if (label === "Kinder") return "K";
  const m = /^Grade (\d+)$/.exec(label);
  return m ? `G${m[1]}` : label;
}

/** Roughly what a full grade label ("Grade 1") needs at the axis's 12px type, plus the gap that keeps adjacent labels from touching. */
const FULL_LABEL_PX = 52;

export function GradeLevelBarChart({
  data,
  height = 260,
  shortLabels = false,
}: {
  data: { name: string; value: number }[];
  /** Accepts "100%" so the chart can fill a card stretched by its grid row. */
  height?: number | string;
  /** Force abbreviated axis labels regardless of measured width. */
  shortLabels?: boolean;
}) {
  // The card this chart sits in is a different width at every breakpoint
  // (full-width on tablet and lg, squeezed beside a fixed-width rail from xl
  // to a bit past it, roomier again past that). Measuring the plot directly
  // means the labels never overlap, whichever layout put the card there.
  const [containerRef, containerWidth] = useElementWidth();
  const intro = useChartIntro();
  const useShortLabels =
    shortLabels ||
    (containerWidth > 0 && containerWidth < data.length * FULL_LABEL_PX);

  const max = Math.max(...data.map((d) => d.value), 0);
  // Round the axis up to a clean ceiling so the tallest bar never touches the
  // top of the plot and the labels above it always have room.
  const step = max <= 8 ? 2 : max <= 20 ? 4 : Math.ceil(max / 5);
  const ceiling = Math.max(Math.ceil((max + step / 2) / step) * step, step * 2);
  const ticks = Array.from(
    { length: Math.floor(ceiling / step) + 1 },
    (_, i) => i * step,
  );

  return (
    <div ref={containerRef} className="w-full" style={{ height }}>
      <IntroBox attach={intro.attach} intro={intro.intro}>
      <ResponsiveContainer
        width="100%"
        height="100%"
        debounce={CHART_RESIZE_DEBOUNCE_MS}
      >
        <BarChart
          data={data}
          margin={{ top: 24, right: 8, left: 0, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="hsl(var(--border))"
          />
          <XAxis
            dataKey="name"
            tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }}
            tickLine={false}
            axisLine={{ stroke: "hsl(var(--border))" }}
            interval={0}
            {...(useShortLabels ? { tickFormatter: shortGradeLabel } : {})}
          />
          <YAxis
            allowDecimals={false}
            domain={[0, ceiling]}
            ticks={ticks}
            tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }}
            tickLine={false}
            axisLine={false}
            width={32}
          />
          <Tooltip
            contentStyle={{
              ...tooltipStyle,
              background: "hsl(var(--popover))",
              color: "hsl(var(--popover-foreground))",
            }}
            cursor={{ fill: "hsl(var(--muted))", opacity: 0.5 }}
            formatter={(value) => [`${Number(value ?? 0)} learners`, ""]}
          />
          <Bar
            dataKey="value"
            fill="hsl(var(--aral))"
            radius={[6, 6, 0, 0]}
            maxBarSize={56}
            {...(intro.intro ? { isAnimationActive: false, shape: introBar(0) } : NO_ANIMATION)}
          >
            <LabelList
              dataKey="value"
              position="top"
              offset={8}
              style={{
                fontSize: 12,
                fontWeight: 600,
                fill: "hsl(var(--foreground))",
              }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      </IntroBox>
    </div>
  );
}

/**
 * Slice palette for categorical pies: shades of the blue primary, lightest
 * first, in the style of the shadcn "Pie Chart - Legend". Violet stays out —
 * it is reserved for ARAL.
 */
const PIE_COLORS = [
  "hsl(213 94% 78%)",
  "hsl(214 92% 66%)",
  "hsl(217 91% 56%)",
  "hsl(221 83% 48%)",
  "hsl(224 76% 40%)",
  "hsl(226 71% 32%)",
  "hsl(228 66% 25%)",
];

type PieLegendEntry = { value?: string; color?: string };

/** Centred, wrapping legend: a small square swatch and the name, no values. */
function PieLegend({ payload }: { payload?: readonly PieLegendEntry[] }) {
  if (!payload?.length) return null;
  return (
    <ul className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 pt-3 text-sm font-medium text-foreground">
      {payload.map((entry) => (
        <li key={entry.value} className="flex items-center gap-2">
          <span
            className="size-3.5 shrink-0 rounded-[3px]"
            style={{ backgroundColor: entry.color }}
            aria-hidden
          />
          {entry.value}
        </li>
      ))}
    </ul>
  );
}

export function DashboardPieChart({
  data,
  height = 280,
}: {
  data: { name: string; value: number }[];
  height?: number;
}) {
  const intro = useChartIntro();
  return (
    <div className="w-full" style={{ height }}>
      <IntroBox attach={intro.attach} intro={intro.intro}>
      <ResponsiveContainer
        width="100%"
        height="100%"
        debounce={CHART_RESIZE_DEBOUNCE_MS}
      >
        <PieChart>
          <Tooltip
            contentStyle={{
              ...tooltipStyle,
              background: "hsl(var(--popover))",
              color: "hsl(var(--popover-foreground))",
            }}
            formatter={(value, name) => [
              Number(value ?? 0).toLocaleString(),
              name,
            ]}
          />
          <Legend verticalAlign="bottom" content={<PieLegend />} />
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            outerRadius="90%"
            label={false}
            labelLine={false}
            isAnimationActive={false}
            className={intro.intro ? "chart-pie-intro" : undefined}
          >
            {data.map((d, i) => (
              <Cell
                key={d.name}
                fill={PIE_COLORS[i % PIE_COLORS.length]}
                stroke={PIE_COLORS[i % PIE_COLORS.length]}
                strokeWidth={1}
              />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      </IntroBox>
    </div>
  );
}

export function DashboardLineChart({
  data,
  color = "hsl(var(--primary))",
  height = 220,
  tickFontSize = 11,
}: {
  data: Point[];
  color?: string;
  height?: number;
  /** Summary charts need every tick at 12px; dashboards keep their existing 11px. */
  tickFontSize?: number;
}) {
  const keyed = data.map((d) => ({
    label: d.name ?? d.date ?? "",
    value: d.value,
  }));
  const intro = useChartIntro();

  return (
    <div className="w-full" style={{ height }}>
      <IntroBox attach={intro.attach} intro={intro.intro}>
      <ResponsiveContainer
        width="100%"
        height="100%"
        debounce={CHART_RESIZE_DEBOUNCE_MS}
      >
        <LineChart
          data={keyed}
          margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="hsl(var(--border))"
          />
          <XAxis dataKey="label" tick={{ fontSize: tickFontSize }} />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: tickFontSize }}
            width={32}
          />
          <Tooltip contentStyle={tooltipStyle} />
          <Line
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={2}
            dot={{ r: 3 }}
            activeDot={{ r: 5 }}
            {...NO_ANIMATION}
            className={intro.intro ? "chart-line-intro chart-line-step-0" : undefined}
          />
        </LineChart>
      </ResponsiveContainer>
      </IntroBox>
    </div>
  );
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** "11-19" (MM-DD) → "Nov 19"; anything else is shown as is. */
function monthDayLabel(label: string): string {
  const m = /^(\d{2})-(\d{2})$/.exec(label);
  if (!m) return label;
  const month = MONTHS[Number(m[1]) - 1];
  return month ? `${month} ${Number(m[2])}` : label;
}

/**
 * Quiet trend lines in the shadcn/ui chart style: smooth strokes, no dots
 * until hovered, no axis lines, faint horizontal guides and no y-axis, with a
 * legend under the plot. The tooltip carries the exact figures.
 */
export function SmoothLineChart({
  data,
  series,
  height = 280,
}: {
  /** One row per x value; `label` is the x value ("11-19" shows as "Nov 19"). */
  data: { label: string; [key: string]: string | number }[];
  series: { key: string; label: string; color: string }[];
  height?: number;
}) {
  const keyed = data.map((d) => ({ ...d, label: monthDayLabel(d.label) }));
  const intro = useChartIntro();

  return (
    <div className="w-full">
      <div className="w-full" style={{ height }}>
        <IntroBox attach={intro.attach} intro={intro.intro}>
        <ResponsiveContainer
          width="100%"
          height="100%"
          debounce={CHART_RESIZE_DEBOUNCE_MS}
        >
          <LineChart
            data={keyed}
            margin={{ top: 12, right: 16, left: 16, bottom: 0 }}
          >
            <CartesianGrid
              vertical={false}
              stroke="hsl(var(--border))"
              strokeOpacity={0.6}
            />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={10}
              interval="preserveStartEnd"
              tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }}
            />
            <YAxis hide domain={[0, "auto"]} />
            <Tooltip
              cursor={{ stroke: "hsl(var(--border))" }}
              content={({ active, label, payload }) => {
                if (!active || !payload?.length) return null;
                const byKey = new Map(
                  payload.map((p) => [String(p.dataKey), p.value]),
                );
                return (
                  <div style={tooltipStyle} className="px-3 py-2 shadow-md">
                    <p className="mb-1 font-medium">{label}</p>
                    {/* Caller's series order (lowest reading level first), text in
                      the theme colour for contrast, a dot for the line colour. */}
                    <ul className="space-y-0.5">
                      {series.map((sr) => (
                        <li key={sr.key} className="flex items-center gap-2">
                          <span
                            aria-hidden
                            className="size-2 shrink-0 rounded-full"
                            style={{ backgroundColor: sr.color }}
                          />
                          <span className="flex-1">{sr.label}</span>
                          <span className="font-medium tabular-nums">
                            {Number(byKey.get(sr.key) ?? 0).toLocaleString(
                              "en-US",
                            )}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              }}
            />
            {series.map((sr, i) => (
              <Line
                key={sr.key}
                type="monotone"
                dataKey={sr.key}
                name={sr.label}
                stroke={sr.color}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
                // One after another: a CSS wipe (globals.css), started with the box.
                {...NO_ANIMATION}
                className={intro.intro ? `chart-line-intro chart-line-step-${Math.min(i, 3)}` : undefined}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
        </IntroBox>
      </div>
      {/* Legend as plain HTML under the plot: long labels wrap onto more lines
          on a phone without overlapping the axis, in the caller's order. */}
      <ul className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1.5 text-sm font-medium text-foreground">
        {series.map((sr) => (
          <li key={sr.key} className="flex items-center gap-2">
            <span
              aria-hidden
              className="h-1.5 w-5 shrink-0 rounded-full"
              style={{ backgroundColor: sr.color }}
            />
            {sr.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * A bare donut ring: no legend, no labels. The caller draws its own centre
 * figure and legend around it, so the ring can sit inside any card layout.
 */
export function DonutRing({
  data,
  size = 200,
}: {
  data: { name: string; value: number; color: string }[];
  size?: number;
}) {
  const intro = useChartIntro();
  return (
    <div style={{ width: size, height: size }}>
      <IntroBox attach={intro.attach} intro={intro.intro}>
      <ResponsiveContainer width="100%" height="100%" debounce={CHART_RESIZE_DEBOUNCE_MS}>
        <PieChart>
          <Tooltip
            contentStyle={{
              ...tooltipStyle,
              background: "hsl(var(--popover))",
              color: "hsl(var(--popover-foreground))",
            }}
            formatter={(value, name) => [Number(value ?? 0).toFixed(1), name]}
          />
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius="64%"
            outerRadius="100%"
            paddingAngle={2}
            stroke="none"
            isAnimationActive={false}
            className={intro.intro ? "chart-pie-intro" : undefined}
          >
            {data.map((d) => (
              <Cell key={d.name} fill={d.color} />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      </IntroBox>
    </div>
  );
}
