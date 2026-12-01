import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";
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

/**
 * A settings page while it loads, in that page's own shape. The settings
 * layout keeps the hero and the Settings card on screen, so this draws only
 * the content beside it:
 * - `profile`: the photo card, then the account form;
 * - `security`: the password and email forms side by side;
 * - `school`: the one school details form.
 */
export function SettingsContentSkeleton({
  variant = "profile",
}: {
  variant?: "profile" | "security" | "school";
}) {
  return (
    <RouteLoadingOverlay>
      <div aria-hidden data-slot="settings-skeleton">
        {variant === "security" ? (
          <div className="grid items-start gap-4 lg:gap-6 xl:grid-cols-2">
            <FormCardSkeleton fields={3} note />
            <FormCardSkeleton fields={3} note />
          </div>
        ) : variant === "school" ? (
          <FormCardSkeleton fields={5} />
        ) : (
          <div className="space-y-4 lg:space-y-6">
            <Surface className="space-y-3 rounded-lg p-5">
              <Skeleton className="h-5 w-28" />
              <div className="flex items-center gap-4">
                <Skeleton className="size-16 shrink-0 rounded-full" />
                <div className="space-y-2">
                  <Skeleton className="h-3 w-40" />
                  <Skeleton className="h-11 w-36 lg:h-9" />
                </div>
              </div>
            </Surface>
            <FormCardSkeleton fields={6} pairs />
          </div>
        )}
      </div>
    </RouteLoadingOverlay>
  );
}
