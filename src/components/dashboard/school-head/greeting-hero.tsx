import { CalendarDays, CalendarRange } from "lucide-react";
import { SCHOOL_TIME_ZONE, parseLocalDateKey } from "@/lib/date-keys";
import type { DashboardQuote } from "@/lib/dashboard/quotes";
import { PageHero } from "@/components/shell/page-hero";
import { GreetingIntro } from "./greeting-intro";
import { Snowman } from "@/components/dashboard/snowman";

function greetingFor(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

/**
 * The School Head dashboard hero. Copied from
 * `src/components/dashboard/teacher/greeting-hero.tsx`, not shared — see
 * `docs/school-head-ui-rework.md` section 3.3 for why sharing would force the
 * teacher component to branch on the default subtitle, the meta chip, the
 * Super Admin override and the quote pool. Adds a `meta` chip line and the
 * Super Admin variant (section 3.8) on top of the teacher shape.
 */
export function SchoolHeadGreetingHero({
  firstName,
  todayKey,
  bannerSrc,
  quote,
  subtitle,
  meta,
  isSuperAdminView = false,
  wave = true,
  art = true,
}: {
  /** The head's first name — or, in the Super Admin view, the school's name. */
  firstName: string;
  /** `YYYY-MM-DD`; the snapshot crosses a JSON cache, so it is never a Date. */
  todayKey: string;
  bannerSrc: string;
  /** Omit to show no quote (the Super Admin dashboard). */
  quote?: DashboardQuote;
  subtitle?: string;
  /** Third line: active school year, grade-level count and section count. */
  meta?: string;
  /** A Super Admin drilling in is inspecting, not being welcomed (section 3.8). */
  isSuperAdminView?: boolean;
  /** The waving-hand emoji after the name. */
  wave?: boolean;
  /**
   * False: a plain liquid glass card with no banner art (the dashboards since
   * owner 2026-12-03, where the art sits in the Enrolled learners card).
   */
  art?: boolean;
}) {
  const hour = Number(
    new Intl.DateTimeFormat("en-PH", {
      timeZone: SCHOOL_TIME_ZONE,
      hour: "numeric",
      hour12: false,
    }).format(new Date())
  );

  // No timeZone: `parseLocalDateKey` already produced the civil date as a
  // runtime-local midnight, and re-projecting it would shift the day.
  const dateLabel = new Intl.DateTimeFormat("en-PH", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(parseLocalDateKey(todayKey));

  const eyebrow = isSuperAdminView ? "Super Admin view" : `${greetingFor(hour)},`;
  const resolvedSubtitle =
    subtitle ??
    (isSuperAdminView
      ? "Every figure below is this school's."
      : "Here's what your school needs today.");

  /*
   * Placement below lg (see PageHero): identical to the teacher greeting
   * hero's values (`docs/school-head-ui-rework.md` section 3.3) — the teacher
   * file is the origin of these two strings, duplicated knowingly rather than
   * editing a component this rework must not touch (spec risk R9).
   */
  const content = (
    <>
      <GreetingIntro className={art ? "lg:max-xl:relative lg:max-xl:z-10 lg:max-xl:max-w-[22rem] lg:max-xl:rounded-lg lg:max-xl:bg-card/90 lg:max-xl:p-4 lg:max-xl:shadow-card lg:max-xl:backdrop-blur-md" : undefined}>
        <p className="hidden text-xs font-semibold uppercase tracking-[0.14em] text-slate-600 dark:text-slate-300 lg:block">
          {eyebrow}
        </p>
        <p
          className={`font-semibold text-blue-600 dark:text-blue-300 lg:hidden ${
            isSuperAdminView ? "text-lg sm:text-2xl" : "text-2xl"
          }`}
        >
          {eyebrow}
        </p>
        {/* Narrow phones show the art right of 63%; keep the title left of it.
            A school name (Super Admin view) is longer than a first name, so it
            is set smaller and wraps instead of running into the character. */}
        <h1
          className={`mt-0.5 font-extrabold tracking-tight text-slate-950 text-balance dark:text-white max-[439px]:max-w-[62%] lg:text-4xl ${
            "text-3xl leading-tight sm:text-4xl"
          }`}
        >
          {isSuperAdminView ? (
            firstName
          ) : (
            <>
              {firstName}!{wave ? <>&nbsp;<span aria-hidden>👋</span></> : null}
            </>
          )}
        </h1>
        <p className="mt-2 line-clamp-2 max-w-52 text-base max-[439px]:max-w-[52%] max-[439px]:line-clamp-3 leading-snug lg:line-clamp-none text-slate-600 dark:text-slate-300 sm:max-w-md lg:text-lg lg:text-slate-800">
          {resolvedSubtitle}
        </p>
        {meta ? (
          <p className="mt-2 inline-flex w-fit items-center max-[439px]:max-w-[62%] gap-2 rounded-md border border-border/80 bg-card/90 px-3 py-1.5 text-xs font-medium text-foreground sm:text-sm">
            <CalendarRange aria-hidden className="size-3.5 shrink-0 text-muted-foreground sm:size-4" />
            {meta}
          </p>
        ) : null}
        {quote ? (
          <blockquote className="mt-4 hidden max-w-lg text-sm italic leading-relaxed text-slate-600 dark:text-slate-300 lg:block">
            &ldquo;{quote.text}&rdquo;
            <footer className="not-italic">— {quote.author}</footer>
          </blockquote>
        ) : null}
        <p className="mt-4 inline-flex w-fit items-center gap-2 rounded-md border border-border/80 bg-card/90 px-3 py-2 text-sm font-semibold text-foreground lg:hidden">
          <CalendarDays aria-hidden className="size-4 text-muted-foreground" />
          {dateLabel}
        </p>
      </GreetingIntro>
    </>
  );

  if (!art) {
    return (
      // Liquid glass, like the cards below it (owner 2026-12-03).
      <section className="liquid-glass snow-cap snow-cap-lg mt-2 rounded-xl px-5 py-5 lg:px-8 lg:py-6">
        {content}
        <Snowman className="pointer-events-none absolute bottom-0 drop-shadow-[0_2px_4px_rgba(30,64,175,0.22)] right-6 hidden h-[96%] w-auto md:block lg:right-12" />
      </section>
    );
  }

  return (
    <PageHero
      bannerSrc={bannerSrc}
      artClassName="right-[calc(18%-272px)] sm:right-[calc(23%-272px)]"
      phoneMaskClassName="max-[439px]:[&>img]:[mask-image:linear-gradient(to_right,transparent_63%,black_65%),linear-gradient(to_bottom,transparent_49%,black_53%)]"
    >
      {/*
       * Below lg the hero art is masked to a right-side sliver, so text needs
       * no backing. From xl the section is wide enough that the fade's
       * transparent band (22% of the section) clears the text column on its
       * own. Only lg–xl (1024–1279, `docs` calls this out as the crushed
       * range) is narrow enough that the fade's transparent band is too
       * narrow and the quote/meta text sits on the opaque art and the "Same
       * learners, Brighter tomorrows" doodle — so only that range gets a
       * translucent scrim behind the text.
       */}
      {/* A large greeting shrinks into place, then each line rises in; the rest of the page waits. */}
      {content}
    </PageHero>
  );
}
