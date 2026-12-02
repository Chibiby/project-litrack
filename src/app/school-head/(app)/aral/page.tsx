import { Suspense, cache } from "react";
import type { Prisma } from "@prisma/client";
import { Sparkles } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { SCHOOL_HEAD_ROUTES } from "@/lib/routes/school-head";
import { resolveSchoolHeadView } from "@/lib/school-head/view";
import { GRADE_LEVEL_LABELS } from "@/lib/constants/enum-labels";
import { SchoolHeadPage } from "@/components/school-head/school-head-page";
import { SchoolHeadHero } from "@/components/school-head/school-head-hero";
import { EmptyState } from "@/components/dashboard/empty-state";
import { AralProgramStatGroups } from "@/components/school-head/aral-program/stat-groups";
import { StatGroupSkeleton } from "@/components/admin/management/summary-cards";
import { classifyAralTeacher, ARAL_TEACHER_DEPED, ARAL_TEACHER_NON_DEPED } from "@/lib/summary/queries/aral";
import { AralTutorsCard } from "@/components/school-head/aral-program/aral-tutors-card";
import { AralTutorsSkeleton } from "@/components/school-head/aral-program/aral-tutors-skeleton";
import { AralTutorsClient } from "@/components/school-head/aral-program/aral-tutors-client";
import { aralProgramStats, groupAralLearnersByTutor } from "@/components/school-head/aral-program/tutors";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{ schoolId?: string }>;
}

const NAME = { firstName: true, lastName: true } as const;

/**
 * The school's ARAL learners grouped by tutor. `cache` so the stat groups and
 * the tutor list share one query per request.
 */
const loadAralProgram = cache(async (schoolId: string) => {
  const programWhere: Prisma.LearnerWhereInput = {
    schoolId,
    deletedAt: null,
    archivedAt: null,
    isAralLearner: true,
  };

  const learners = await prisma.learner.findMany({
    relationLoadStrategy: "join",
    where: programWhere,
    select: {
      id: true,
      ...NAME,
      aralEnrolledAt: true,
      gradeLevel: { select: { type: true } },
      section: { select: { name: true } },
      teacher: { select: NAME },
      aralTeacher: {
        select: {
          id: true,
          ...NAME,
          isActive: true,
          deletedAt: true,
          teacherProfile: { select: { employmentType: true, designation: true } },
        },
      },
    },
  });

  return groupAralLearnersByTutor(
    learners.map((l) => ({
      id: l.id,
      firstName: l.firstName,
      lastName: l.lastName,
      aralEnrolledAt: l.aralEnrolledAt,
      gradeLabel: GRADE_LEVEL_LABELS[l.gradeLevel.type] ?? l.gradeLevel.type,
      sectionName: l.section?.name ?? null,
      adviser: l.teacher,
      aralTeacher: l.aralTeacher && {
        ...l.aralTeacher,
        kind: tutorKind(l.aralTeacher.teacherProfile),
      },
    }))
  );
});

/** DepEd or volunteer by the summaries' one rule; null when the profile answers neither. */
function tutorKind(profile: { employmentType: string | null; designation: string | null } | null) {
  const kind = classifyAralTeacher(profile?.employmentType ?? null, profile?.designation ?? null);
  return kind === ARAL_TEACHER_DEPED ? "DEPED" : kind === ARAL_TEACHER_NON_DEPED ? "NON_DEPED" : null;
}

async function AralStatsBody({ schoolId }: { schoolId: string }) {
  return <AralProgramStatGroups stats={aralProgramStats(await loadAralProgram(schoolId))} />;
}

async function AralTutorsBody({ schoolId }: { schoolId: string }) {
  const { tutors, unassigned } = await loadAralProgram(schoolId);

  if (tutors.length === 0) {
    return (
      <div className="space-y-4">
        <EmptyState
          icon={Sparkles}
          title="No ARAL tutors yet"
          description="A teacher is listed here once they tutor at least one ARAL learner."
        />
        {unassigned.length > 0 ? <AralTutorsClient tutors={[]} unassigned={unassigned} /> : null}
      </div>
    );
  }

  return <AralTutorsClient tutors={tutors} unassigned={unassigned} />;
}

export default async function SchoolHeadAralPage({ searchParams }: PageProps) {
  const { schoolId } = await searchParams;
  const { view } = await resolveSchoolHeadView(schoolId, SCHOOL_HEAD_ROUTES.aral);

  return (
    <SchoolHeadPage
      title="ARAL program"
      view={view}
      hero={
        <SchoolHeadHero
          title="ARAL program"
          subtitle="ARAL tutors and the learners they teach."
        />
      }
      contentClassName="space-y-4"
    >
      <Suspense fallback={<StatGroupSkeleton variant="teachers" />}>
        <AralStatsBody schoolId={view.schoolId} />
      </Suspense>
      <AralTutorsCard>
        <Suspense fallback={<AralTutorsSkeleton />}>
          <AralTutorsBody schoolId={view.schoolId} />
        </Suspense>
      </AralTutorsCard>
    </SchoolHeadPage>
  );
}
