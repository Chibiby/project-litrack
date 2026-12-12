"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * A 0–100 percent: drag the slider, or click the number to type it
 * (owner 2026-12-12). A native range input, so arrow keys, Page Up/Down,
 * Home/End and screen readers work without extra code.
 */
export function PercentSlider({
  value,
  onChange,
  label,
  disabled,
}: {
  value: number;
  onChange: (next: number) => void;
  /** Names the control for screen readers, e.g. the competency. */
  label: string;
  disabled?: boolean;
}) {
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState(String(value));
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (typing) inputRef.current?.select();
  }, [typing]);

  const commit = () => {
    const n = Number(text.trim().replace(/%$/, ""));
    if (text.trim() !== "" && Number.isFinite(n)) {
      onChange(Math.min(100, Math.max(0, Math.round(n))));
    }
    setTyping(false);
  };

  return (
    <div className="flex items-center gap-3">
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={value}
        disabled={disabled}
        aria-label={`${label}: percent of learners who did not master it`}
        aria-valuetext={`${value}%`}
        onChange={(e) => onChange(Number(e.target.value))}
        className={cn(
          "h-11 min-w-0 flex-1 cursor-pointer accent-primary disabled:cursor-not-allowed lg:h-6",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded"
        )}
      />
      {typing ? (
        <input
          ref={inputRef}
          type="number"
          inputMode="numeric"
          min={0}
          max={100}
          value={text}
          aria-label={`${label}: type the percent`}
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commit();
            } else if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              setTyping(false);
            }
          }}
          className="h-9 w-16 shrink-0 rounded-md border border-input bg-background px-2 text-right text-sm tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      ) : (
        <button
          type="button"
          disabled={disabled}
          aria-label={`${value}%. Type the percent for ${label}`}
          onClick={() => {
            setText(String(value));
            setTyping(true);
          }}
          className={cn(
            "h-9 w-16 shrink-0 rounded-md border px-2 text-right text-sm font-semibold tabular-nums transition-colors",
            "hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60",
            value > 0
              ? "border-warning-400 bg-warning-50 text-warning-950 dark:bg-warning-950 dark:text-warning-100"
              : "border-border text-muted-foreground"
          )}
        >
          {value}%
        </button>
      )}
    </div>
  );
}
