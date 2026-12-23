"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { clarityProjectId, type ClarityRole } from "@/lib/clarity/policy";
import { stopClarity, syncClarity } from "@/lib/clarity/recorder";
import { useTestLabClarity } from "@/lib/clarity/test-lab-switch";

/**
 * The browser half of `ClarityForUser`, which decides on the server whether
 * this mounts at all. A Test Lab demo session (`testLab`) records only while its
 * switch is on. Off unless `NEXT_PUBLIC_CLARITY_PROJECT_ID` is set.
 */
export function ClarityRecorder({ role, testLab = false }: { role: ClarityRole; testLab?: boolean }) {
  const projectId = clarityProjectId();
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const switchedOn = useTestLabClarity();
  const active = projectId !== null && (!testLab || switchedOn);

  useEffect(() => {
    if (active && projectId) syncClarity(projectId, { role, testLab });
    else stopClarity();
  }, [active, projectId, role, testLab, pathname, search]);

  useEffect(() => stopClarity, []);

  return null;
}
