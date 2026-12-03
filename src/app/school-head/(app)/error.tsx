"use client";

import { RouteError } from "@/components/errors/route-error";
import { SCHOOL_HEAD_ROUTES } from "@/legacy/lib/routes/school-head";

export default function SchoolHeadError(props: {
  error: Error & { digest?: string };
  retry: () => void;
  reset: () => void;
}) {
  return (
    <RouteError
      {...props}
      scope="School head"
      homeHref={SCHOOL_HEAD_ROUTES.dashboard}
      homeLabel="Back to dashboard"
    />
  );
}
