import { BookOpenCheck, Sparkles, UserCheck, UserX } from "lucide-react";
import { Surface } from "@/components/ui/surface";
import { DonutRing } from "@/components/dashboard/lazy-charts";
import { GroupMiniCard, NoTrend } from "@/components/admin/management/summary-cards";

// PLACEHOLDER (owner 2026-12-02): the School section's stat-group shape with
// stand-in labels and numbers until the real ARAL figures are decided.
const PLACEHOLDER_RING = [
  { name: "Placeholder A", hint: "Placeholder detail", value: 4.2, color: "hsl(217 91% 56%)" },
  { name: "Placeholder B", hint: "Placeholder detail", value: 2.6, color: "hsl(224 76% 40%)" },
  { name: "Placeholder C", hint: "Placeholder detail", value: 1.5, color: "hsl(213 94% 78%)" },
] as const;

/**
 * Two stat groups above the ARAL tutor list, in the School section's layout: a
 * headline figure with four breakdown cards, and a ring with its legend.
 * Placeholder text and numbers for now.
 */
export function AralProgramStatGroups() {
  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-10">
      <div className="min-w-0 lg:col-span-6">
        <Surface
          as="section"
          aria-label="Placeholder headline (placeholder figures)"
          className="flex min-w-0 flex-col gap-4 p-4 sm:p-5"
        >
          <h2 className="pt-1 text-sm font-medium text-muted-foreground">Placeholder headline</h2>
          <div className="flex flex-col gap-2">
            <p className="text-4xl font-bold tabular-nums tracking-tight sm:text-[2.75rem]">24</p>
            <NoTrend />
          </div>
          <div className="glass-card rounded-xl border border-foreground/[0.08] p-2.5 dark:border-white/10">
            <p className="px-1 pb-2 text-xs font-medium text-muted-foreground">Breakdown</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <GroupMiniCard accent label="Placeholder one" value={12} icon={Sparkles} />
              <GroupMiniCard label="Placeholder two" value={8} icon={UserCheck} />
              <GroupMiniCard label="Placeholder three" value={3} icon={UserX} />
              <GroupMiniCard label="Placeholder four" value={1} icon={BookOpenCheck} />
            </div>
          </div>
        </Surface>
      </div>
      <Surface
        as="section"
        aria-label="Placeholder chart (placeholder figures)"
        className="flex min-w-0 flex-col gap-4 p-4 sm:p-5 lg:col-span-4"
      >
        <h2 className="pt-1 text-sm font-medium text-muted-foreground">Placeholder chart</h2>
        <div className="flex flex-1 flex-col items-center gap-5 sm:flex-row sm:justify-center lg:flex-col xl:flex-row">
          <div className="relative shrink-0">
            <DonutRing
              data={PLACEHOLDER_RING.map(({ name, value, color }) => ({ name, value, color }))}
              size={176}
            />
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <p className="text-3xl font-bold tabular-nums tracking-tight">3.7</p>
              <p className="text-2xs text-muted-foreground">placeholder</p>
            </div>
          </div>
          <ul className="w-full min-w-0 space-y-2.5 sm:max-w-64">
            {PLACEHOLDER_RING.map((e) => (
              <li key={e.name} className="flex min-w-0 items-center gap-2.5">
                <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: e.color }} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium">{e.name}</p>
                  <p className="text-2xs text-muted-foreground">{e.hint}</p>
                </div>
                <p className="text-sm font-semibold tabular-nums">{e.value.toFixed(1)}</p>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-2xs text-muted-foreground">Placeholder caption for this chart.</p>
      </Surface>
    </div>
  );
}
