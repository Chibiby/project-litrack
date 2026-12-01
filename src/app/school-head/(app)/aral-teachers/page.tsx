import { redirect } from "next/navigation";
import { SCHOOL_HEAD_ROUTES } from "@/lib/routes/school-head";

export const dynamic = "force-dynamic";

/**
 * The ARAL Tutors page was folded into the Teachers page's "ARAL tutors" tab
 * (owner 2026-12-01). Kept as a redirect so bookmarks and old links still land,
 * carrying a Super Admin's `?schoolId=` along.
 */
export default async function SchoolHeadAralTeachersRedirect({
  searchParams,
}: {
  searchParams: Promise<{ schoolId?: string; q?: string }>;
}) {
  const { schoolId, q } = await searchParams;
  const qs = new URLSearchParams();
  if (schoolId) qs.set("schoolId", schoolId);
  if (q) qs.set("q", q);
  const query = qs.toString();
  redirect(`${SCHOOL_HEAD_ROUTES.teachersAral}${query ? `?${query}` : ""}`);
}
