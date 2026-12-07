import { CalendarDays } from "lucide-react";
import { SCHOOL_TIME_ZONE, parseLocalDateKey } from "@/lib/date-keys";
import { PageHero } from "@/components/shell/page-hero";

function greetingFor(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

/**
 * v2 dashboard hero. The banner art is right-anchored behind the text; its
 * left half is soft cloud, so the greeting stays legible over it. Mobile
 * carries the date chip, because the mobile header has no date. No quote
 * (owner 2026-12-07).
 */
export function GreetingHero({
  firstName,
  todayKey,
  subtitle,
  bannerSrc,
}: {
  firstName: string;
  /** `YYYY-MM-DD`; the snapshot crosses a JSON cache, so it is never a Date. */
  todayKey: string;
  subtitle?: string;
  bannerSrc: string;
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

  const greeting = greetingFor(hour);

  /*
   * Placement below lg (see PageHero): the teacher's head centre sits at
   * 72.2% of the image, so `right: calc(23% - 272px)` puts it at 77% of the
   * hero from sm to lg, as in the mockup; the narrowest phones use 82% so the
   * hair clears the greeting. Below 440px there is no room beside the
   * greeting, so two unioned gradients hide just the handwriting (left of
   * 64%, above 51%).
   */
  return (
    <PageHero
      bannerSrc={bannerSrc}
      // The dashboard greeting is larger than a page title and keeps more
      // room under it before the cards (owner 2026-12-07).
      className="pb-4 lg:pb-6"
      artClassName="right-[calc(18%-272px)] sm:right-[calc(23%-272px)]"
      // lg only (1024–1279): the hero box is narrowest here (sidebar takes a
      // quarter of the viewport, and the art is still full-size and
      // right-0), so the illustration reaches further into the text column
      // than at xl+. The art's own left edge fades out there, so the greeting
      // reads on the banner's pastel ground. (A white scrim over the text
      // used to do this, and washed out the banner behind it.)
      phoneMaskClassName="max-[439px]:[&>img]:[mask-image:linear-gradient(to_right,transparent_63%,black_65%),linear-gradient(to_bottom,transparent_49%,black_53%)] lg:max-xl:[&>img]:[mask-image:linear-gradient(to_right,transparent_57%,black_67%)]"
    >
      <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl lg:text-4xl">
        {greeting}, {firstName}!&nbsp;<span aria-hidden>👋</span>
      </h1>
      <p className="mt-1.5 text-sm text-muted-foreground sm:text-base">
        {subtitle ?? "Here's what's happening with your class today."}
      </p>
      <p className="mt-2 inline-flex w-fit items-center gap-1.5 text-xs font-medium text-muted-foreground lg:hidden">
        <CalendarDays aria-hidden className="size-4 text-muted-foreground" />
        {dateLabel}
      </p>
    </PageHero>
  );
}
