import { BookOpen, Sprout, TrendingUp, Trophy, type LucideIcon } from "lucide-react";
import { AralReportStatGroup } from "@/components/aral/aral-report-stat-group";
import { bosyRingEntries, type BosyStatCard, type BosyTier } from "@/lib/aral/bosy";

const TIER_ICON: Record<BosyTier, LucideIcon> = {
  tier1: Sprout,
  tier2: BookOpen,
  tier3: TrendingUp,
  tier4: Trophy,
};

/** The BOSY figures: total ARAL learners, one card per Filipino tier, and the tier ring. */
export function BosyStatCards({ cards }: { cards: BosyStatCard[] }) {
  const total = cards.find((c) => c.key === "total");
  return (
    <AralReportStatGroup
      title={total?.label ?? "Total ARAL learners"}
      total={total?.value ?? 0}
      hint={total?.hint ?? ""}
      cards={cards
        .filter((c): c is BosyStatCard & { key: BosyTier } => c.key !== "total")
        .map((c) => ({ label: c.label, value: c.value, icon: TIER_ICON[c.key] }))}
      ring={{
        title: "BOSY reading levels",
        entries: bosyRingEntries(cards),
        centre: String(total?.value ?? 0),
        centreLabel: "ARAL learners",
        footnote: "Grouped by the Filipino level recorded at enrolment.",
      }}
    />
  );
}
