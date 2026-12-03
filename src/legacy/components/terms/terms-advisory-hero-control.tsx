"use client";

import { useRouter } from "next/navigation";
import { AdvisorySelect } from "@/legacy/components/learners/advisory-select";
import { sheetHref, type SheetUrlState } from "@/lib/terms/sheet-view";
import { runGuarded } from "@/lib/ui/unsaved-guard";

/**
 * The End of Terms advisory switcher, floated in the page hero's top-right
 * corner. Sized down on phones so it never overlaps the title; `PageHero`
 * supplies the tinted surface behind it. Picking an advisory clears Section,
 * which lists the new scope's sections.
 *
 * `kinderSectionIds`/`kinderBasePath` let a mixed-advisory teacher pick a
 * Kindergarten section from this same dropdown: owner decision overrides the
 * spec's "All advisories" default for a Kinder+numeric mix — there is no
 * combined grid, so picking a Kinder section navigates away to its own route
 * instead of narrowing this sheet. Both optional and unused by any other
 * caller of this control.
 *
 * A non-empty `kinderSectionIds` also means this teacher's advisories mix
 * Kindergarten with other grades, so the dropdown drops "All advisories" too
 * (owner decision) — `page.tsx` defaults such a teacher's scope to their
 * non-Kinder advisory instead, via `resolveAdvisoryTarget`.
 */
export function TermsAdvisoryHeroControl({
  basePath,
  state,
  advisories,
  kinderSectionIds,
  kinderBasePath,
  className = "h-11 w-36 gap-1.5 px-2 text-xs max-sm:[&_svg:first-child]:hidden sm:w-44 sm:gap-2 sm:px-3 sm:text-sm lg:w-56",
}: {
  basePath: string;
  state: SheetUrlState;
  advisories: readonly { id: string; label: string }[];
  kinderSectionIds?: readonly string[];
  kinderBasePath?: string;
  className?: string;
}) {
  const router = useRouter();
  const kinderSet = kinderSectionIds ? new Set(kinderSectionIds) : null;
  const isMixed = Boolean(kinderSectionIds && kinderSectionIds.length > 0);
  return (
    <AdvisorySelect
      advisories={advisories}
      value={state.advisory}
      onChange={(advisory) => {
        if (advisory && kinderSet?.has(advisory) && kinderBasePath) {
          const sp = new URLSearchParams();
          if (state.schoolId) sp.set("schoolId", state.schoolId);
          sp.set("advisory", advisory);
          const kinderHref = `${kinderBasePath}?${sp.toString()}`;
          runGuarded(() => router.push(kinderHref, { scroll: false }));
          return;
        }
        const href = sheetHref(basePath, { ...state, advisory, section: "all" });
        runGuarded(() => router.push(href, { scroll: false }));
      }}
      showAllOption={!isMixed}
      className={className}
    />
  );
}
