import type { AdminTier, UserRole } from "@prisma/client";
import { ClarityRecorder } from "@/components/clarity/clarity-recorder";
import { isDeveloperAdmin } from "@/lib/auth/admin-tier";
import { readImpersonation } from "@/lib/auth/impersonation-session";
import { readTestLabSession } from "@/lib/auth/test-lab";
import type { ClarityRole } from "@/lib/clarity/policy";
import { testLabPersonaEmail } from "@/lib/test-lab/personas";

type ClarityUser = {
  id: string;
  role: UserRole;
  adminTier: AdminTier | null;
  schoolId: string | null;
  email: string;
};

function clarityRole(user: ClarityUser): ClarityRole {
  switch (user.role) {
    case "TEACHER":
      return "teacher";
    case "SCHOOL_HEAD":
      return "school-head";
    case "DISTRICT_ADMIN":
      return "district-admin";
    case "SUPER_ADMIN":
      return isDeveloperAdmin(user) ? "developer-admin" : "division-admin";
  }
}

/**
 * Microsoft Clarity for the signed-in account, on every role's layout. An admin
 * impersonating a real account is never recorded. A Test Lab session is, but
 * only as a demo account proven here from the session row and the database, and
 * only while its switch is on. The role reaches Clarity as a tag; nothing that
 * identifies the person does.
 */
export async function ClarityForUser({ user }: { user: ClarityUser }) {
  const impersonating = (await readImpersonation())?.targetUserId === user.id;
  // The demo district admin has no school for `readTestLabSession` to check.
  const testLab =
    impersonating && (user.email === testLabPersonaEmail("district") || (await readTestLabSession(user)));
  if (impersonating && !testLab) return null;
  return <ClarityRecorder role={clarityRole(user)} testLab={testLab} />;
}
