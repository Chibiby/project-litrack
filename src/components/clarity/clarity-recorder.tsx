"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { clarityProjectId } from "@/lib/clarity/policy";
import { stopClarity, syncClarity } from "@/lib/clarity/recorder";
import { useTestLabClarity } from "@/lib/clarity/test-lab-switch";

/**
 * Microsoft Clarity for a teacher's or School Head's own session, and for a
 * Test Lab demo session (`testLab`) while its switch is on. The layouts decide
 * which on the server, and mount nothing when an admin is impersonating a real
 * account. Off unless `NEXT_PUBLIC_CLARITY_PROJECT_ID` is set.
 */
export function ClarityRecorder({ testLab = false }: { testLab?: boolean }) {
  const projectId = clarityProjectId();
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const switchedOn = useTestLabClarity();
  const active = projectId !== null && (!testLab || switchedOn);

  useEffect(() => {
    if (active && projectId) syncClarity(projectId, { testLab });
    else stopClarity();
  }, [active, projectId, testLab, pathname, search]);

  useEffect(() => stopClarity, []);

  return null;
}
