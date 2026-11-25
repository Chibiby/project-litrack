"use server";

import { z } from "zod";
import { action } from "@/lib/errors/action";
import { AppError } from "@/lib/errors/app-error";
import { parseInput } from "@/lib/errors/validation";
import { requireUser } from "@/lib/auth/session";
import { isDemoVisible } from "@/lib/demo/session";
import { enrolledBySchool } from "@/lib/dashboard/admin-bento";

const schoolYearSchema = z.object({
  schoolYear: z.string().trim().regex(/^\d{4}-\d{4}$/, "Choose a school year"),
});

/**
 * Rows for the dashboard's Export button: enrolled learners per school for one
 * school year. Counts only, no learner data, so nothing is audited.
 */
export const exportEnrolledBySchool = action(
  "exportEnrolledBySchool",
  async (input: unknown): Promise<{ ok: true; rows: { district: string; school: string; enrolled: number }[] }> => {
    const user = await requireUser("SUPER_ADMIN");
    if (user.role !== "SUPER_ADMIN") {
      throw new AppError("AUTH_FORBIDDEN", { params: { what: "the division export" }, context: { role: user.role } });
    }
    const { schoolYear } = parseInput(schoolYearSchema, input);
    return { ok: true, rows: await enrolledBySchool(schoolYear, await isDemoVisible()) };
  },
  { verb: "export enrolled learners" }
);
