import { redirect } from "next/navigation";
import { SCHOOL_HEAD_ROUTES } from "@/legacy/lib/routes/school-head";

/** Legacy path kept so old bookmarks resolve instead of 404ing. */
export default function SchoolHeadPasswordRedirectPage() {
  redirect(SCHOOL_HEAD_ROUTES.settingsSecurity);
}
