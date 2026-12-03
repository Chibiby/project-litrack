import { cn } from "@/lib/utils";

/**
 * A Santa hat worn by the LITRACK logo for the holidays (owner request
 * 2026-12-03). Decorative only: hidden from screen readers, and it never takes
 * pointer events, so the logo link underneath still gets every click.
 */
export function SantaHat({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 32"
      aria-hidden="true"
      focusable="false"
      className={cn("pointer-events-none", className)}
    >
      {/* Red cone, drooping to the right. */}
      <path d="M6 24 C9 12 18 4 28 6 C33 7 36 12 35 17 C31 13 26 12 22 14 C19 16 17 20 16 24 Z" fill="#dc2626" />
      {/* Shading on the fold. */}
      <path d="M22 14 C26 12 31 13 35 17 C31 15 27 15 24 16 Z" fill="#991b1b" />
      {/* White fur brim. */}
      <rect x="3" y="21" width="24" height="7" rx="3.5" fill="#f8fafc" />
      {/* Pom-pom. */}
      <circle cx="35" cy="18.5" r="4" fill="#f8fafc" />
    </svg>
  );
}
