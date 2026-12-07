import { CheckCircle2, ClipboardCheck, DoorOpen, Hourglass } from "lucide-react";
import { AralReportStatGroup } from "@/components/aral/aral-report-stat-group";
import { mosyRingEntries, mosyUpdatedPct, type MosyStats } from "@/lib/aral/mosy";

/** The MOSY figures: total ARAL learners, the four status cards, and the progress ring. */
export function MosyStatCards({ stats }: { stats: MosyStats }) {
  const total = stats.cards.find((c) => c.key === "total");
  return (
    <AralReportStatGroup
      title={total?.label ?? "Total ARAL learners"}
      total={stats.total}
      hint={total?.hint ?? ""}
      cards={[
        { label: "Updated MOSY level", value: `${stats.updated} / ${stats.total}`, icon: ClipboardCheck },
        { label: "For MOSY decision", value: stats.forDecision, icon: Hourglass },
        { label: "Moved out", value: stats.movedOut, icon: DoorOpen },
        { label: "Stay in ARAL", value: stats.stay, icon: CheckCircle2 },
      ]}
      ring={{
        title: "MOSY progress",
        entries: mosyRingEntries(stats),
        centre: `${mosyUpdatedPct(stats)}%`,
        centreLabel: "MOSY level saved",
        footnote: "Waiting for decision: level saved, move out or stay not chosen yet.",
      }}
    />
  );
}
