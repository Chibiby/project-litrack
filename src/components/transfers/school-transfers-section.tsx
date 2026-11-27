import { parseTransferKind } from "@/lib/transfers/queries";
import { TransferPanel } from "./transfer-panel";

/**
 * The cross-school transfer workspace, shared by the Division Admin and
 * District admin Transfer pages. Unlike a School Head, who only ever acts for
 * their own school, an admin acts for any school in scope: sends, cancels,
 * accepts or declines exactly as that school's head would
 * (`resolveTransferActor` checks the scope again on every action).
 *
 * There is no pick-a-school step any more (owner request 2026-11-27): the page
 * opens on the requested school, or the first one, and the sender is changed
 * in the list's toolbar. The picked school's transfer totals sit above the
 * list and the history panel beside them, where a chart would be.
 *
 * `schools` must already be limited to the caller's scope: a `school` param
 * that is not in it falls back to the first school, and is never queried.
 */
export function SchoolTransfersSection({
  schools,
  schoolParam,
  kindParam,
  basePath,
}: {
  schools: { id: string; name: string }[];
  schoolParam: string;
  kindParam: string | undefined;
  /** The page the sender picker and kind tabs navigate to. */
  basePath: string;
}) {
  const schoolId = schools.some((school) => school.id === schoolParam) ? schoolParam : (schools[0]?.id ?? "");
  const { param } = parseTransferKind(kindParam);
  const href = (kind: string) => `${basePath}?school=${encodeURIComponent(schoolId)}&kind=${kind}`;

  return (
    <div className="min-w-0 space-y-4">
      {schoolId ? (
        <TransferPanel schoolId={schoolId} kindParam={param} kindHref={href} board={{ basePath, schools }} />
      ) : (
        <p className="rounded-lg border border-border/60 bg-card p-6 text-sm text-muted-foreground">
          There is no active school to transfer from yet.
        </p>
      )}
    </div>
  );
}
