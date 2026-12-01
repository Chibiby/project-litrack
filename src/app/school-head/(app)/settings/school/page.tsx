import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { roleHomePath } from "@/lib/auth/roles";
import { Surface, SurfaceBody, SurfaceHeader } from "@/components/ui/surface";
import { SchoolInfoForm } from "@/components/school-head/school-info-form";

export const dynamic = "force-dynamic";

/**
 * Settings > School: the head edits the school's name and address here. It
 * replaced the School group's Overview page (owner 2026-12-01), whose path now
 * redirects to this one.
 */
export default async function SchoolHeadSettingsSchoolPage() {
  const user = await requireUser("SCHOOL_HEAD");
  // A Super Admin passing the role check has no school of their own to edit.
  if (!user.schoolId) redirect(roleHomePath(user.role));

  const school = await prisma.school.findUnique({
      where: { id: user.schoolId },
      select: {
        name: true,
        schoolIdCode: true,
        address: true,
        region: true,
        division: true,
        district: true,
      },
  });
  if (!school) redirect(roleHomePath(user.role));

  return (
    <>
        <Surface as="section" className="rounded-lg">
          <SurfaceHeader>
            <h2 className="text-base font-semibold">School details</h2>
          </SurfaceHeader>
          <SurfaceBody>
            <SchoolInfoForm school={school} />
          </SurfaceBody>
        </Surface>
    </>
  );
}
