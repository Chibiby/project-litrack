"use client";

import { useRef, type KeyboardEvent } from "react";
import { FileSpreadsheet, FileText } from "lucide-react";
import { cn } from "@/lib/utils";

export type ExportFormat = "EXCEL" | "PDF";

const OPTIONS: { value: ExportFormat; label: string; ext: string; Icon: typeof FileText }[] = [
  { value: "EXCEL", label: "Excel", ext: ".xlsx", Icon: FileSpreadsheet },
  { value: "PDF", label: "PDF", ext: ".pdf", Icon: FileText },
];

/**
 * The file-format switch every export popover uses (owner 2026-12-07): both
 * formats stay on screen, so the other choice is never hidden behind a
 * dropdown. A radio group: click or tap a side, or move with the arrow keys.
 */
export function ExportFormatToggle({
  value,
  onChange,
  disabled,
  labelledBy,
  className,
}: {
  value: ExportFormat;
  onChange: (next: ExportFormat) => void;
  disabled?: boolean;
  /** Id of the visible "Format" label. */
  labelledBy?: string;
  className?: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? 1
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? -1
          : 0;
    if (step === 0) return;
    e.preventDefault();
    const next = (index + step + OPTIONS.length) % OPTIONS.length;
    onChange(OPTIONS[next].value);
    refs.current[next]?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      aria-label={labelledBy ? undefined : "File format"}
      className={cn("grid grid-cols-2 gap-1 rounded-lg bg-muted p-1", className)}
    >
      {OPTIONS.map((o, i) => {
        const checked = value === o.value;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            disabled={disabled}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cn(
              "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors lg:min-h-9",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-muted",
              "disabled:pointer-events-none disabled:opacity-50",
              checked
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:bg-background/50 hover:text-foreground active:bg-background/70"
            )}
          >
            <o.Icon className="size-4 shrink-0" aria-hidden />
            {o.label}
            <span className="text-xs font-normal text-muted-foreground">{o.ext}</span>
          </button>
        );
      })}
    </div>
  );
}
