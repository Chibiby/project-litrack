import { ALWAYS_LIGHT_PATHS, DARK_DEFAULT_PREFIXES, DEFAULT_THEME, THEME_STORAGE_KEY } from "@/lib/theme";

/**
 * Blocking inline script that applies the stored theme before first paint.
 *
 * Without this, a dark-mode user sees a white flash on every hard navigation:
 * the server renders light (it cannot read localStorage) and React only
 * corrects it after hydration. Must stay synchronous and in <head> order —
 * do not add `defer` or `async`, and do not move it below <body> content.
 *
 * Deliberately does NOT consult prefers-color-scheme. With nothing stored, the
 * admin console (DARK_DEFAULT_PREFIXES) starts dark and every other page starts
 * DEFAULT_THEME (light) — the inline copy of `defaultThemeFor`. The sign-in pages (ALWAYS_LIGHT_PATHS) stay
 * light — the inline copy of `isAlwaysLightPath`.
 */
export function ThemeScript() {
  const js = `(function(){try{var t=localStorage.getItem(${JSON.stringify(
    THEME_STORAGE_KEY
  )});var p=location.pathname;if(p.length>1)p=p.replace(/\\/+$/,"");if(t!=="dark"&&t!=="light"){t=${JSON.stringify(
    DEFAULT_THEME
  )};${JSON.stringify(
    DARK_DEFAULT_PREFIXES
  )}.forEach(function(x){if(p===x||p.indexOf(x+"/")===0)t="dark";});}if(t==="dark"&&${JSON.stringify(
    ALWAYS_LIGHT_PATHS
  )}.indexOf(p)<0)document.documentElement.classList.add("dark");}catch(e){}})();`;

  return <script dangerouslySetInnerHTML={{ __html: js }} />;
}
