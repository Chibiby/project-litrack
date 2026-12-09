import type { ReactNode } from "react";

/**
 * The card the ARAL tutor list sits in, where Grade and Section has its tab
 * bar: a heading row, then the list and its preview.
 */
export function AralTutorsCard({ children }: { children: ReactNode }) {
  return (
    <section
      aria-labelledby="aral-tutors-heading"
      className="min-w-0 overflow-hidden snow-cap rounded-lg border border-border/60 bg-card"
    >
      <div className="border-b border-border/60 px-3 py-2.5 sm:px-4">
        <h2 id="aral-tutors-heading" className="text-sm font-semibold">
          ARAL tutors
        </h2>
        <p className="text-xs text-muted-foreground">
          Pick a tutor to see their ARAL learners. This list is read-only.
        </p>
      </div>
      <div className="min-w-0 p-3 sm:p-4">{children}</div>
    </section>
  );
}
