import { BookOpenText, CalendarX2, ClipboardList, Sparkles } from "lucide-react";
import { Surface } from "@/components/ui/surface";
import { CountUp } from "@/components/ui/count-up";
import {
  GroupMiniCard,
  NoTrend,
  RankedRingCard,
} from "@/components/admin/management/summary-cards";
import { getTeacherRosterSummary } from "@/lib/learners/teacher-roster-summary";

/**
 * The teacher Learners page's stat group, in the admin Teachers page's shape
 * (owner request 2026-12-03): the teacher's active learners as the headline
 * with four breakdown cards (6/10), beside a ring of learners per grade and
 * section (4/10).
 *
 * Counted over the whole active roster, not the list's current tab or
 * filters: the cards frame the list, and its footer reports the filtered view.
 */
export async function TeacherLearnerStatGroup({
  assignedGradeIds,
  teacherId,
  isSuperAdmin,
}: {
  assignedGradeIds: string[];
  teacherId: string;
  isSuperAdmin: boolean;
}) {
  const s = await getTeacherRosterSummary({ assignedGradeIds, teacherId, isSuperAdmin });
  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-10">
      <div className="min-w-0 lg:col-span-6">
        <Surface
          as="section"
          aria-label="Learners"
          className="flex min-w-0 flex-col gap-2 p-4 sm:gap-4 sm:p-5 lg:h-full"
        >
          <h2 className="pt-1 text-sm font-medium text-muted-foreground">Learners</h2>
          <div className="flex flex-col gap-2">
            <p className="text-3xl font-bold tabular-nums tracking-tight sm:text-[2.75rem]">
              <CountUp value={s.learners} />
            </p>
            <NoTrend />
          </div>
          <div className="glass-card rounded-xl border border-foreground/[0.08] p-2.5 dark:border-white/10">
            <p className="px-1 pb-2 text-xs font-medium text-muted-foreground max-sm:sr-only">Breakdown</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <GroupMiniCard accent label="ARAL learners" value={s.aralLearners} icon={Sparkles} />
              <GroupMiniCard label="Profiling pending" value={s.pendingProfiles} icon={ClipboardList} />
              <GroupMiniCard label="Low reading level" value={s.lowReading} icon={BookOpenText} />
              <GroupMiniCard label="Low attendance rate" value={s.lowAttendance} icon={CalendarX2} />
            </div>
          </div>
        </Surface>
      </div>
      <RankedRingCard
        title="Learners by grade and section"
        entries={s.bySection}
        centre={s.learners.toLocaleString()}
        centreLabel="learners"
        footnote="Low reading level: the two lowest bands in English or Filipino. Low attendance rate: ARAL learners present on under 75% of recorded days in the last 30 days."
      />
    </div>
  );
}
