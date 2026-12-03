/**
 * Theme constants and pure resolution logic.
 *
 * Deliberately DOM-free so it is unit-testable in the node vitest env and
 * importable from both server and client components.
 *
 * Dark is the default (owner 2026-12-03; was light under spec R9), whatever
 * the OS prefers — LITRACK is used on shared school desktops whose OS theme is
 * not the user's choice. A user who picks light in the header keeps light: the
 * stored choice always wins.
 */

export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "litrack.theme";

export const DEFAULT_THEME: Theme = "dark";

/**
 * Screens that always render light, whatever the stored theme: the two sign-in
 * pages are painted over a daytime illustration that a dark theme would fight.
 * The stored preference is left alone, so the app turns dark again after
 * sign-in. Mirrored inline in ThemeScript, which cannot import.
 */
export const ALWAYS_LIGHT_PATHS: readonly string[] = ["/login", "/admin/login"];

export function isAlwaysLightPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const trimmed = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return ALWAYS_LIGHT_PATHS.includes(trimmed);
}

/** Whether `.dark` belongs on <html> for this theme on this path. */
export function shouldApplyDark(theme: Theme, pathname: string | null | undefined): boolean {
  return theme === "dark" && !isAlwaysLightPath(pathname);
}

/**
 * Roles still on the previous release (teacher, School Head, District admin)
 * keep its light default until they take the new look. Mirrored inline in
 * ThemeScript, which cannot import.
 */
export const LIGHT_DEFAULT_PREFIXES: readonly string[] = ["/teacher", "/school-head", "/district"];

/** The theme a user who never picked one gets on this path. */
export function defaultThemeFor(pathname: string | null | undefined): Theme {
  if (!pathname) return DEFAULT_THEME;
  return LIGHT_DEFAULT_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"))
    ? "light"
    : DEFAULT_THEME;
}

/** Narrow an untrusted localStorage value to a Theme. */
export function resolveInitialTheme(stored: string | null, pathname?: string | null): Theme {
  return stored === "dark" || stored === "light" ? stored : defaultThemeFor(pathname);
}
