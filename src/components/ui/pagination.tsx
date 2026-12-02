"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, MoreHorizontal } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { IdlePrefetch, PrefetchLink } from "@/components/nav/prefetch-link";
import { LinkStatusPulse, useListNavigate, useListPending } from "@/components/nav/list-navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { adjacentPages } from "@/lib/nav/list-params";
import { pageWindow } from "@/lib/ui/page-window";
import { cn } from "@/lib/utils";

/*
 * shadcn/ui Pagination, adapted to LITRACK: our Button sizes (44px touch
 * floor below `lg`), real links that prefetch the neighbouring pages, and the
 * shared list-navigation loading dot. The primitives below follow shadcn's
 * API; `PageNav` puts them together for a server-paginated list.
 */

export function Pagination({ className, ...props }: React.ComponentProps<"nav">) {
  return <nav data-slot="pagination" className={cn("flex", className)} {...props} />;
}

export function PaginationContent({ className, ...props }: React.ComponentProps<"ul">) {
  return <ul data-slot="pagination-content" className={cn("flex flex-row items-center gap-1", className)} {...props} />;
}

export function PaginationItem({ className, ...props }: React.ComponentProps<"li">) {
  return <li data-slot="pagination-item" className={className} {...props} />;
}

/** Classes for one page link: the current page is outlined, the rest ghost. */
export function paginationLinkClass({
  isActive = false,
  size = "icon",
  className,
}: {
  isActive?: boolean;
  size?: "icon" | "default";
  className?: string;
} = {}) {
  return cn(
    buttonVariants({ variant: isActive ? "outline" : "ghost", size }),
    "relative tabular-nums",
    size === "default" && "gap-1 px-2.5",
    className
  );
}

export function PaginationEllipsis({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      aria-hidden
      data-slot="pagination-ellipsis"
      className={cn("flex size-9 items-center justify-center text-muted-foreground", className)}
      {...props}
    >
      <MoreHorizontal className="size-4" />
    </span>
  );
}

/** The link element a pager renders: `href`, classes, accessible name, contents. */
export type PageLinkComponent = React.ComponentType<{
  href: string;
  className?: string;
  children: React.ReactNode;
  "aria-label"?: string;
  "aria-current"?: "page";
}>;

type PageNavProps = {
  page: number;
  totalPages: number;
  /** Accessible name of the nav, e.g. "Teachers pages". */
  label: string;
  className?: string;
  /**
   * A quiet pager for a toolbar row: chevrons only, small muted page numbers
   * with little padding, the current page underlined rather than outlined
   * (owner decision 2026-11-27).
   */
  compact?: boolean;
} & (
  | {
      /** URL of a page. Pages navigate as real links. */
      hrefFor: (page: number) => string;
      /**
       * Link element to render instead of the default prefetching link with
       * the list-navigation loading dot (e.g. a table frame's own link).
       */
      linkAs?: PageLinkComponent;
      onPageChange?: never;
      pending?: never;
    }
  | {
      /** Pages change in place, without navigating. */
      onPageChange: (page: number) => void;
      /** A page change is in flight: the controls report busy. */
      pending?: boolean;
      hrefFor?: never;
      linkAs?: never;
    }
);

/**
 * Previous · 1 2 3 … 9 · Next. On a phone the numbers give way to "3 / 9" so
 * the row never wraps. Renders nothing for a single page. A page number past
 * the end (an old bookmark) sends Previous to the real last page.
 */
export function PageNav(props: PageNavProps) {
  const { page, totalPages, label, className, compact = false } = props;
  const stepWord = compact ? "hidden" : "hidden sm:inline";
  // While a list navigation is in flight every link reports busy with
  // aria-disabled — never `disabled`, which would drop keyboard focus.
  const listPending = useListPending();
  const navigate = useListNavigate();
  if (totalPages <= 1) return null;

  const goTo = (target: number) => {
    if (props.onPageChange) props.onPageChange(target);
    else navigate(props.hrefFor(target), compact ? { scroll: false } : undefined);
  };

  const adjacent = adjacentPages(page, totalPages);
  const previousPage = page > totalPages ? totalPages : page - 1;

  function control(
    target: number,
    content: React.ReactNode,
    options: { className: string; ariaLabel?: string; current?: boolean }
  ) {
    const ariaCurrent = options.current ? ("page" as const) : undefined;
    if (props.onPageChange) {
      const onPageChange = props.onPageChange;
      return (
        <button
          type="button"
          className={options.className}
          aria-label={options.ariaLabel}
          aria-current={ariaCurrent}
          aria-disabled={props.pending || undefined}
          onClick={() => {
            if (!props.pending) onPageChange(target);
          }}
        >
          {content}
        </button>
      );
    }
    const href = props.hrefFor(target);
    const LinkAs = props.linkAs;
    if (LinkAs) {
      return (
        <LinkAs href={href} className={options.className} aria-label={options.ariaLabel} aria-current={ariaCurrent}>
          {content}
        </LinkAs>
      );
    }
    return (
      <PrefetchLink
        href={href}
        intent={adjacent.includes(target)}
        // The quiet pager sits above the table: changing page keeps the
        // reader where they are instead of jumping to the top of the page.
        scroll={compact ? false : undefined}
        className={options.className}
        aria-label={options.ariaLabel}
        aria-current={ariaCurrent}
        aria-disabled={listPending || undefined}
      >
        {content}
        <LinkStatusPulse overlay silent={compact} />
      </PrefetchLink>
    );
  }

  const stepClass = compact
    ? paginationLinkClass({ className: "size-8 max-sm:size-11" })
    : paginationLinkClass({ size: "default" });
  const numberClass = (isActive: boolean) =>
    compact
      ? cn(
          "relative inline-flex h-8 min-w-6 items-center justify-center rounded-sm px-1 text-xs tabular-nums outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
          isActive
            ? "font-semibold text-foreground underline decoration-primary decoration-2 underline-offset-[6px]"
            : "text-muted-foreground hover:text-foreground"
        )
      : paginationLinkClass({ isActive });

  return (
    <Pagination aria-label={label} className={cn("shrink-0", className)}>
      <PaginationContent>
        <PaginationItem>
          {page > 1 ? (
            control(
              previousPage,
              <>
                <ChevronLeft aria-hidden />
                <span className={stepWord}>Previous</span>
              </>,
              { className: stepClass, ariaLabel: "Previous page" }
            )
          ) : (
            // No page before this one: a real disabled control, not a link.
            <button type="button" disabled className={stepClass} aria-label="Previous page">
              <ChevronLeft aria-hidden />
              <span className={stepWord}>Previous</span>
            </button>
          )}
        </PaginationItem>

        <PaginationItem className="sm:hidden">
          <span className={cn("whitespace-nowrap px-2 tabular-nums text-foreground", compact ? "text-xs" : "text-sm")}>
            {page.toLocaleString()} / {totalPages.toLocaleString()}
          </span>
        </PaginationItem>

        {pageWindow(page, totalPages).map((entry, i) => (
          <PaginationItem key={entry === "gap" ? `gap-${i}` : entry} className="hidden sm:block">
            {entry === "gap" ? (
              <JumpToPage totalPages={totalPages} compact={compact} onGo={goTo} />
            ) : (
              control(entry, entry.toLocaleString(), {
                className: numberClass(entry === page),
                ariaLabel: `Page ${entry}`,
                current: entry === page,
              })
            )}
          </PaginationItem>
        ))}

        <PaginationItem>
          {page < totalPages ? (
            control(
              page + 1,
              <>
                <span className={stepWord}>Next</span>
                <ChevronRight aria-hidden />
              </>,
              { className: stepClass, ariaLabel: "Next page" }
            )
          ) : (
            <button type="button" disabled className={stepClass} aria-label="Next page">
              <span className={stepWord}>Next</span>
              <ChevronRight aria-hidden />
            </button>
          )}
        </PaginationItem>
      </PaginationContent>
      {/* This page's rows come first; the next page loads in the background. */}
      {props.hrefFor && !props.linkAs && page < totalPages ? (
        <IdlePrefetch href={props.hrefFor(page + 1)} />
      ) : null}
    </Pagination>
  );
}

/**
 * The "…" in a pager: a button that opens a small box to type an exact page
 * number and go there (owner decision 2026-11-27).
 */
function JumpToPage({
  totalPages,
  compact,
  onGo,
}: {
  totalPages: number;
  compact: boolean;
  onGo: (page: number) => void;
}) {
  const id = React.useId();
  const [open, setOpen] = React.useState(false);
  const [value, setValue] = React.useState("");
  const target = Number(value);
  const valid = Number.isInteger(target) && target >= 1 && target <= totalPages;
  const showError = value !== "" && !valid;

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setValue("");
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Go to a page"
          title="Go to a page"
          className={cn(
            "inline-flex items-center justify-center rounded-sm text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:text-foreground",
            compact ? "h-8 px-0.5 [&>svg]:size-3.5" : "size-9"
          )}
        >
          <MoreHorizontal className="size-4" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent align="center" className="w-60 p-3">
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (!valid) return;
            setOpen(false);
            setValue("");
            onGo(target);
          }}
        >
          <label htmlFor={id} className="text-xs font-medium">
            Go to page
          </label>
          <div className="mt-1.5 flex gap-2">
            <Input
              id={id}
              type="number"
              inputMode="numeric"
              min={1}
              max={totalPages}
              autoFocus
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder={`1–${totalPages.toLocaleString()}`}
              aria-invalid={showError || undefined}
              aria-describedby={`${id}-hint`}
              className="h-11 tabular-nums lg:h-9"
            />
            <Button type="submit" className="h-11 lg:h-9" disabled={!valid}>
              Go
            </Button>
          </div>
          <p
            id={`${id}-hint`}
            className={cn("mt-1.5 text-xs", showError ? "text-destructive" : "text-muted-foreground")}
          >
            {showError
              ? `Enter a page from 1 to ${totalPages.toLocaleString()}.`
              : `${totalPages.toLocaleString()} pages in all.`}
          </p>
        </form>
      </PopoverContent>
    </Popover>
  );
}
