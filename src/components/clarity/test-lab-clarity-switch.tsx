"use client";

import { useId } from "react";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { clarityProjectId } from "@/lib/clarity/policy";
import { setTestLabClarity, useTestLabClarity } from "@/lib/clarity/test-lab-switch";

/** The full control on the Test Lab page. */
export function TestLabClaritySwitch() {
  const id = useId();
  const on = useTestLabClarity();
  const available = clarityProjectId() !== null;

  return (
    <div className="flex items-start gap-3 rounded-lg border border-border px-3 py-3">
      <div className="min-w-0 flex-1 space-y-0.5">
        <Label htmlFor={id}>Record with Clarity</Label>
        <p id={`${id}-help`} className="text-xs text-muted-foreground">
          {available
            ? "Records the pages you open as a demo teacher or School Head, with text and images hidden. Password, profile, settings, audit, import and search pages are never recorded. Turns off when you close this tab."
            : "Clarity is not set up on this site yet. Add its project ID and deploy again to use this."}
        </p>
      </div>
      <Switch
        id={id}
        checked={available && on}
        onCheckedChange={setTestLabClarity}
        disabled={!available}
        aria-describedby={`${id}-help`}
      />
    </div>
  );
}

/** The compact control in the Test Lab banner, so it can change while a page is open. */
export function TestLabClarityBannerSwitch() {
  const id = useId();
  const on = useTestLabClarity();
  if (clarityProjectId() === null) return null;

  return (
    <div className="flex items-center gap-2">
      <Label htmlFor={id} className="text-sm">
        {on ? "Clarity on" : "Clarity off"}
      </Label>
      <Switch id={id} checked={on} onCheckedChange={setTestLabClarity} aria-label="Record with Clarity" />
    </div>
  );
}
