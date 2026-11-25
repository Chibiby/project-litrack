"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Papa from "papaparse";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { callAction } from "@/lib/ui/call-action";
import { exportEnrolledBySchool } from "@/lib/actions/admin-dashboard";
import { cn } from "@/lib/utils";

/**
 * The bento's School Year picker. The choice lives in the URL (`?sy=`), so the
 * server renders that year's figures and the page can be shared or reloaded.
 */
export function SchoolYearPicker({ value, options }: { value: string; options: string[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();

  return (
    <Select
      value={value}
      onValueChange={(next) => {
        const query = new URLSearchParams(params.toString());
        query.set("sy", next);
        startTransition(() => router.push(`${pathname}?${query.toString()}`, { scroll: false }));
      }}
    >
      <SelectTrigger
        aria-label="School year"
        className={cn("h-11 w-auto gap-2 rounded-full border-transparent bg-card px-3 text-xs font-medium shadow-sm lg:h-8", pending && "opacity-60")}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end">
        {options.map((label) => (
          <SelectItem key={label} value={label}>
            S.Y. {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Downloads enrolled learners per school for the chosen year as a CSV. */
export function EnrolledExportButton({ schoolYear }: { schoolYear: string }) {
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    const res = await callAction(() => exportEnrolledBySchool({ schoolYear }));
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    const csv = Papa.unparse({
      fields: ["District", "School", "Enrolled learners"],
      data: res.rows.map((r) => [r.district, r.school, r.enrolled]),
    });
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `enrolled-learners-${schoolYear}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Button
      type="button"
      variant="ghost"
      className="min-w-28 max-w-44 flex-1 rounded-full bg-primary/10 shadow-sm text-primary hover:bg-primary/15 hover:text-primary dark:bg-primary/20 dark:text-blue-300 dark:hover:bg-primary/25 dark:hover:text-blue-300"
      onClick={run}
      disabled={busy}
    >
      <Download aria-hidden />
      {busy ? "Exporting…" : "Export"}
    </Button>
  );
}
