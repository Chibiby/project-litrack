import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Surface } from "@/components/ui/surface";
import { CountUp } from "@/components/ui/count-up";
import { GroupMiniCard, RankedRingCard } from "@/components/admin/management/summary-cards";

/**
 * The BOSY and MOSY Report figures, in the teacher Learners page's stat-group
 * shape (owner request 2026-12-07): the headline count with four breakdown
 * cards (6/10), beside a ring that splits the same learners (4/10).
 */
export function AralReportStatGroup({
  title,
  total,
  hint,
  cards,
  ring,
}: {
  title: string;
  total: number;
  hint: ReactNode;
  cards: { label: string; value: number | string; icon: LucideIcon }[];
  ring: {
    title: string;
    entries: { name: string; value: number }[];
    centre: string;
    centreLabel: string;
    footnote: string;
  };
}) {
  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-10">
      <div className="min-w-0 lg:col-span-6">
        <Surface
          as="section"
          aria-label={title}
          className="flex min-w-0 flex-col gap-2 p-4 sm:gap-4 sm:p-5 lg:h-full"
        >
          <h2 className="pt-1 text-sm font-medium text-muted-foreground">{title}</h2>
          <div className="flex flex-col gap-2">
            <p className="text-3xl font-bold tabular-nums tracking-tight sm:text-[2.75rem]">
              <CountUp value={total} />
            </p>
            <div className="text-xs text-muted-foreground">{hint}</div>
          </div>
          <div className="glass-card rounded-xl border border-foreground/[0.08] p-2.5 dark:border-white/10">
            <p className="px-1 pb-2 text-xs font-medium text-muted-foreground max-sm:sr-only">Breakdown</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {cards.map((card, i) => (
                <GroupMiniCard
                  key={card.label}
                  accent={i === 0}
                  label={card.label}
                  value={card.value}
                  icon={card.icon}
                />
              ))}
            </div>
          </div>
        </Surface>
      </div>
      <RankedRingCard
        title={ring.title}
        entries={ring.entries}
        centre={ring.centre}
        centreLabel={ring.centreLabel}
        footnote={ring.footnote}
      />
    </div>
  );
}
