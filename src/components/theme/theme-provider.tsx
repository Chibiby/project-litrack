"use client";

import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { playThemeWaves } from "@/components/theme/theme-waves";
import {
  DEFAULT_THEME,
  THEME_STORAGE_KEY,
  defaultThemeFor,
  resolveInitialTheme,
  shouldApplyDark,
  type Theme,
} from "@/lib/theme";

type ThemeContextValue = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  /**
   * Flip light/dark. With `origin` (viewport px, usually the clicked button's
   * centre) the new theme grows from there as a circle over the live page.
   */
  toggleTheme: (origin?: ThemeOrigin) => void;
  /** False until the stored preference has been read; use to defer transitions. */
  hydrated: boolean;
};

export type ThemeOrigin = { x: number; y: number };

const ThemeContext = createContext<ThemeContextValue | null>(null);

/** `explicit`: the user picked a theme (stored), so it wins over the per-path default. */
type ThemeSnapshot = { theme: Theme; hydrated: boolean; explicit: boolean };

const SERVER_THEME_SNAPSHOT: ThemeSnapshot = { theme: DEFAULT_THEME, hydrated: false, explicit: false };

/**
 * Module store backing the read side of `theme`. `themeSnapshotStale` starts
 * true so the very first read goes to storage; it is set true again once the
 * last subscriber unmounts, so a fresh mount (a real remount, or — in
 * tests — a fresh `render()`) reads fresh rather than inheriting whatever an
 * earlier mount cached. A mounted provider never re-polls beyond that, same
 * as the old effect's `[]` dependency array.
 */
let themeSnapshot: ThemeSnapshot = SERVER_THEME_SNAPSHOT;
let themeSnapshotStale = true;
const themeListeners = new Set<() => void>();

function subscribeTheme(listener: () => void): () => void {
  themeListeners.add(listener);
  return () => {
    themeListeners.delete(listener);
    if (themeListeners.size === 0) {
      themeSnapshotStale = true;
    }
  };
}

function getThemeSnapshot(): ThemeSnapshot {
  if (themeSnapshotStale) {
    themeSnapshotStale = false;
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(THEME_STORAGE_KEY);
    } catch {
      // Private mode / blocked storage — keep the default.
    }
    themeSnapshot = {
      theme: resolveInitialTheme(stored, window.location.pathname),
      hydrated: true,
      explicit: stored === "dark" || stored === "light",
    };
  }
  return themeSnapshot;
}

function getServerThemeSnapshot(): ThemeSnapshot {
  return SERVER_THEME_SNAPSHOT;
}

/**
 * Apply the theme to the DOM and persist it. Single source of truth for
 * "a theme became active" — keeps the class and storage from drifting apart.
 */
function applyTheme(next: Theme): void {
  document.documentElement.classList.toggle(
    "dark",
    shouldApplyDark(next, window.location.pathname)
  );
  try {
    localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // Private mode / blocked storage — the class still applied.
  }
}

/**
 * Applies `.dark` on <html> and persists the choice.
 *
 * `ThemeScript` already set the class before first paint, so the reconciling
 * effect below is a no-op on the happy path — it exists to reconcile React
 * state with the DOM the script produced, and to cover storage-blocked
 * browsers.
 *
 * SSR renders the default; `useSyncExternalStore` swaps in the stored value
 * right after mount (before paint, same timing a layout effect would give),
 * mirrors the useSidebarExpanded pattern — so there is nothing for the server
 * and the client to disagree on at hydration time.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { theme: storedTheme, hydrated, explicit } = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot
  );
  const [override, setOverride] = useState<Theme | null>(null);
  const pathname = usePathname();
  // No stored choice: follow the default of the page now shown, so a client
  // navigation from the admin console (dark) into a role page (light) switches.
  const theme = override ?? (explicit || !hydrated ? storedTheme : defaultThemeFor(pathname ?? window.location.pathname));

  // Client navigation into or out of an always-light screen (signing in,
  // signing out) re-derives the class; the stored choice is untouched.
  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.classList.toggle(
      "dark",
      shouldApplyDark(theme, pathname ?? window.location.pathname)
    );
  }, [hydrated, theme, pathname]);

  const setTheme = useCallback((next: Theme) => {
    setOverride(next);
    applyTheme(next);
  }, []);

  const toggleTheme = useCallback(
    (origin?: ThemeOrigin) => {
      const next: Theme = theme === "dark" ? "light" : "dark";
      playThemeWaves(origin, () => {
        setOverride(next);
        applyTheme(next);
      });
    },
    [theme]
  );

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme, hydrated }}>
      {children}
    </ThemeContext.Provider>
  );
}

/** Like useTheme, but null outside a ThemeProvider (for optional theme UI). */
export function useOptionalTheme(): ThemeContextValue | null {
  return useContext(ThemeContext);
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return ctx;
}
