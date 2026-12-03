import { cn } from "@/lib/utils";

/**
 * A Santa hat worn by the LITRACK logo for the holidays (owner request
 * 2026-12-03). Decorative only: hidden from screen readers, and it never takes
 * pointer events, so the logo link underneath still gets every click.
 *
 * Drawn with its tip flopping to the right; the sidebar mirrors it.
 */
export function SantaHat({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 34"
      aria-hidden="true"
      focusable="false"
      className={cn("pointer-events-none", className)}
    >
      {/* Red body: a wide crown that rises to a peak, then flops over to the right. */}
      <path
        d="M4 25 C4 15 10 6 20 4.5 C27 3.5 33 6 35 13 L31 15 C29.5 11 27 9.5 24.5 10.5 C27 15 28.5 20 29 25 Z"
        fill="#dc2626"
      />
      {/* Shadow on the underside of the flop. */}
      <path d="M24.5 10.5 C27 9.5 29.5 11 31 15 L29 16 C28 13 26.5 11.5 24.5 10.5 Z" fill="#991b1b" />
      {/* Soft highlight on the crown. */}
      <path d="M9 19 C10 13 14 9 19 7.5" stroke="#f87171" strokeWidth="1.6" strokeLinecap="round" fill="none" />
      {/* White fur brim. */}
      <rect x="1.5" y="22" width="30" height="8.5" rx="4.25" fill="#f8fafc" />
      {/* Pom-pom. */}
      <circle cx="33.5" cy="15.5" r="4.5" fill="#f8fafc" />
    </svg>
  );
}
