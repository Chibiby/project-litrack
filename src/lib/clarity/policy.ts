/**
 * What Microsoft Clarity may see (owner 2026-12-23, docs/privacy.md § Microsoft
 * Clarity). Pure, so every rule here is unit tested.
 */

/** Only teachers' and School Heads' own pages. Admin and district are never recorded. */
const RECORDED_ROOTS = ["/teacher", "/school-head"];

/** Path segments that hold credentials, personal account details or security records. */
const EXCLUDED_SEGMENTS = new Set(["password", "profile", "settings", "audit", "import"]);

/** Query keys that carry typed search text, usually a learner's or teacher's name. */
export const PRIVATE_QUERY_KEYS = ["q"] as const;

/** Whether the page at this address may be recorded. Anything unknown is not. */
export function isRecordable(pathname: string, search: string): boolean {
  const inRoot = RECORDED_ROOTS.some((root) => pathname === root || pathname.startsWith(`${root}/`));
  if (!inRoot) return false;
  if (pathname.split("/").some((segment) => EXCLUDED_SEGMENTS.has(segment))) return false;
  const params = new URLSearchParams(search);
  return !PRIVATE_QUERY_KEYS.some((key) => params.has(key));
}

/** The project ID when it is set and well formed, otherwise null (Clarity stays off). */
export function clarityProjectId(
  value: string | undefined = process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID
): string | null {
  const id = value?.trim() ?? "";
  return /^[a-z0-9]{6,20}$/i.test(id) ? id : null;
}

/**
 * Clarity's start settings with ours on top, so a change in the Clarity
 * dashboard cannot loosen them: no cookies, every text and image masked,
 * nothing unmasked, and search words dropped from clicked links.
 */
export function privateStartConfig(config: Record<string, unknown>): Record<string, unknown> {
  return {
    ...config,
    track: false,
    cookies: [],
    content: false,
    unmask: [],
    drop: [...PRIVATE_QUERY_KEYS],
  };
}
