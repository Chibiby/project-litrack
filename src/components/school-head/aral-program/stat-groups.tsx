import { BookOpenCheck, Sparkles, UserCheck, UserRound } from "lucide-react";
import { PhoneFold } from "@/components/ui/phone-fold";
import { Surface } from "@/components/ui/surface";
import { CountUp } from "@/components/ui/count-up";
import { DonutRing } from "@/components/dashboard/lazy-charts";
import { GroupMiniCard, NoTrend } from "@/components/admin/management/summary-cards";
import type { AralProgramStats } from "@/components/school-head/aral-program/tutors";

/** Dark to light for the top tutors; "Others" is always the muted grey. */
const RING_SHADES = [
  "hsl(226 71% 32%)",
  "hsl(221 83% 48%)",
  "hsl(217 91% 62%)",
  "hsl(213 94% 76%)",
] as const;
const OTHERS_SHADE = "hsl(var(--muted-foreground) / 0.45)";

const n = (v: number) => v.toLocaleString("en-PH");

/**
 * Two stat groups above the ARAL tutor list, in the School section's layout:
 * the tutor count with four breakdown cards, and a ring of the tutors with
 * the most ARAL learners (owner 2026-12-02).
 */
export function AralProgramStatGroups({ stats }: { stats: AralProgramStats }) {
  const ring = stats.ring.map((r, i) => ({
    ...r,
    color: r.name === "Others" ? OTHERS_SHADE : RING_SHADES[i % RING_SHADES.length]!,
  }));
  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-10">
      <div className="min-w-0 lg:col-span-6">
        <Surface as="section" aria-label="ARAL tutors" className="flex min-w-0 flex-col gap-2 p-4 sm:gap-4 sm:p-5 lg:h-full">
          <h2 className="pt-1 text-sm font-medium text-muted-foreground">ARAL tutors</h2>
          <div className="flex flex-col gap-2">
            <p className="text-3xl font-bold tabular-nums tracking-tight sm:text-[2.75rem]">
              <CountUp value={stats.tutors} />
            </p>
            <NoTrend />
          </div>
          <div className="glass-card rounded-xl border border-foreground/[0.08] p-2.5 dark:border-white/10">
            <p className="px-1 pb-2 text-xs font-medium text-muted-foreground max-sm:sr-only">Breakdown</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <GroupMiniCard accent label="ARAL learners" value={stats.learners} icon={Sparkles} />
              <GroupMiniCard label="DepEd ARAL tutors" value={stats.deped} icon={UserCheck} />
              <GroupMiniCard label="ARAL volunteers" value={stats.volunteers} icon={UserRound} />
              <GroupMiniCard
                label="Average ARAL learners per tutor"
                value={stats.averagePerTutor ?? 0}
                icon={BookOpenCheck}
              />
            </div>
          </div>
        </Surface>
      </div>
      <Surface as="section" aria-label="ARAL learners per tutor" className="flex min-w-0 flex-col gap-2 p-4 sm:gap-4 sm:p-5 lg:col-span-4">
        <PhoneFold
          label="ARAL learners per tutor"
          className="flex flex-1 flex-col gap-2 sm:gap-4"
          heading={<h2 className="pt-1 text-sm font-medium text-muted-foreground">ARAL learners per tutor</h2>}
        >
          {ring.length === 0 ? (
            <p className="flex flex-1 items-center justify-center py-10 text-center text-sm text-muted-foreground">
              Appears once a teacher tutors an ARAL learner.
            </p>
          ) : (
            <div className="flex flex-1 flex-col items-center gap-5 sm:flex-row sm:justify-center lg:flex-col xl:flex-row">
              <div className="relative shrink-0">
                <DonutRing data={ring} size={176} />
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <p className="text-3xl font-bold tabular-nums tracking-tight">
                    {(stats.averagePerTutor ?? 0).toFixed(1)}
                  </p>
                  <p className="text-2xs text-muted-foreground">average per tutor</p>
                </div>
              </div>
              <ul className="w-full min-w-0 space-y-2.5 sm:max-w-64">
                {ring.map((e) => (
                  <li key={e.name} className="flex min-w-0 items-center gap-2.5">
                    <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: e.color }} />
                    <p title={e.name} className="min-w-0 flex-1 truncate text-xs font-medium">
                      {e.name}
                    </p>
                    <p className="text-sm font-semibold tabular-nums">{n(e.value)}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-2xs text-muted-foreground">
            The four tutors with the most ARAL learners; everyone else is grouped as Others.
          </p>
        </PhoneFold>
      </Surface>
    </div>
  );
}
