"use server";

import { z } from "zod";
import { action } from "@/lib/errors/action";
import { parseInput } from "@/lib/errors/validation";
import { requireAdminScope } from "@/lib/auth/district-scope";
import { enrolledBySchool } from "@/lib/dashboard/admin-bento";
import { dashboardFence } from "@/lib/dashboard/admin-fence";

const schoolYearSchema = z.object({
  schoolYear: z.string().trim().regex(/^\d{4}-\d{4}$/, "Choose a school year"),
});

/**
 * Rows for the dashboard's Export button: enrolled learners per school for one
 * school year, inside the caller's scope (the division, or a District Admin's
 * districts). Counts only, no learner data, so nothing is audited.
 */
export const exportEnrolledBySchool = action(
  "exportEnrolledBySchool",
  async (input: unknown): Promise<{ ok: true; rows: { district: string; school: string; enrolled: number }[] }> => {
    const { scope } = await requireAdminScope();
    const { schoolYear } = parseInput(schoolYearSchema, input);
    const fence = await dashboardFence(scope);
    return { ok: true, rows: await enrolledBySchool(schoolYear, fence.sql) };
  },
  { verb: "export enrolled learners" }
);
