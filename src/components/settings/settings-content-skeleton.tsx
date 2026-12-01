import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";
import { cn } from "@/lib/utils";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";

/** A form card: its heading, `fields` labelled inputs (two per row from sm when `pairs`), then the save button. */
function FormCardSkeleton({
  fields,
  note = false,
  pairs = false,
}: {
  fields: number;
  /** The Test Lab / guidance note some forms open with. */
  note?: boolean;
  pairs?: boolean;
}) {
  return (
    <Surface className="space-y-4 rounded-lg p-5">
      <Skeleton className="h-5 w-36" />
      {note ? <Skeleton className="h-16 w-full rounded-md" /> : null}
      <div className={pairs ? "grid gap-4 sm:grid-cols-2" : "space-y-4"}>
        {Array.from({ length: fields }, (_, i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-11 w-full lg:h-9" />
          </div>
        ))}
      </div>
      <Skeleton className="h-11 w-32 lg:h-9" />
    </Surface>
  );
}

/** ProfilePhotoCard: the CardHeader title, then the 96px avatar beside the hint and button. */
function PhotoCardSkeleton() {
  return (
    <Surface className="rounded-lg">
      <div className="p-6">
        <Skeleton className="h-6 w-28" />
      </div>
      <div className="flex items-center gap-4 px-6 pb-6">
        <Skeleton className="size-24 shrink-0 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-4 w-44" />
          <Skeleton className="h-11 w-32 lg:h-9" />
        </div>
      </div>
    </Surface>
  );
}

/** A form section card of the teacher profile, at its loaded height. */
function SectionCardSkeleton({ className }: { className: string }) {
  return (
    <Surface className={cn("space-y-4 overflow-hidden rounded-lg p-5", className)}>
      <Skeleton className="h-5 w-44" />
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="h-11 w-full lg:h-9" />
        </div>
      ))}
    </Surface>
  );
}

/**
 * A settings page while it loads, in that page's own shape. The settings
 * layout keeps the hero and the Settings card on screen, so this draws only
 * the content beside it:
 * - `profile`: the photo card, then the account form;
 * - `security`: the password and email forms side by side;
 * - `school`: the one school details form;
 * - `teacher-profile`: the photo card, the Cancel / Save row, the Quick
 *   Summary tiles, then the profile form's section cards in two columns.
 */
export function SettingsContentSkeleton({
  variant = "profile",
}: {
  variant?: "profile" | "security" | "school" | "teacher-profile";
}) {
  return (
    <RouteLoadingOverlay>
      <div aria-hidden data-slot="settings-skeleton">
        {variant === "security" ? (
          <div className="grid items-start gap-4 lg:gap-6 xl:grid-cols-2">
            <FormCardSkeleton fields={3} note />
            <FormCardSkeleton fields={3} note />
          </div>
        ) : variant === "teacher-profile" ? (
          // A flex column so the action row can move first below lg, as it does on the page.
          <div className="flex flex-col gap-4 lg:gap-6">
            <PhotoCardSkeleton />
            <div className="grid grid-cols-2 gap-2 max-lg:order-first sm:flex sm:justify-end">
              <Skeleton className="h-11 sm:w-20 lg:h-9" />
              <Skeleton className="h-11 sm:w-36 lg:h-9" />
            </div>
            <Surface className="rounded-lg p-5">
              <Skeleton className="h-6 w-32" />
              <div className="mt-3 grid grid-cols-2 gap-3 xl:grid-cols-4">
                {Array.from({ length: 4 }, (_, i) => (
                  <Skeleton key={i} className="h-24 rounded-lg xl:h-[11.75rem]" />
                ))}
              </div>
            </Surface>
            <div className="grid items-start gap-6 xl:grid-cols-2">
              <div className="flex flex-col gap-6">
                <SectionCardSkeleton className="h-[30.5rem]" />
                <SectionCardSkeleton className="h-[9.875rem]" />
              </div>
              <div className="flex flex-col gap-6">
                <SectionCardSkeleton className="h-[22.5rem]" />
                <SectionCardSkeleton className="h-[23.125rem]" />
              </div>
            </div>
          </div>
        ) : variant === "school" ? (
          <FormCardSkeleton fields={5} />
        ) : (
          <div className="space-y-4 lg:space-y-6">
            <PhotoCardSkeleton />
            <FormCardSkeleton fields={6} pairs />
          </div>
        )}
      </div>
    </RouteLoadingOverlay>
  );
}
