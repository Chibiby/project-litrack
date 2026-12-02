/**
 * A small snowman standing in the greeting card's empty right side (owner
 * 2026-12-03), on a mound of snow. Decorative SVG, shaded white to pale blue
 * like the snow drifts on the cards; the scarf takes the app's primary blue.
 */
export function Snowman({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 120 130"
      className={className}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        <radialGradient id="snowman-ball" cx="0.38" cy="0.32" r="0.75">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.7" stopColor="#f1f6fd" />
          <stop offset="1" stopColor="#cfdcf0" />
        </radialGradient>
        <linearGradient id="snowman-mound" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#dbe6f5" />
        </linearGradient>
      </defs>

      {/* Stick arms, behind the body. */}
      <path d="M38 70 20 56M24 59l-6-1M24 59l-1-6" stroke="#7c5a3c" strokeWidth="2.4" />
      <path d="M82 70l17-15M95 58l6-2M95 58l1-6" stroke="#7c5a3c" strokeWidth="2.4" />

      {/* Mound, body, head. */}
      <path
        d="M4 128c6-10 22-14 56-14s50 4 56 14z"
        fill="url(#snowman-mound)"
        stroke="#c3d2e7"
        strokeWidth="1"
      />
      <circle cx="60" cy="96" r="25" fill="url(#snowman-ball)" stroke="#b4c5de" strokeWidth="1" />
      <circle cx="60" cy="58" r="19" fill="url(#snowman-ball)" stroke="#b4c5de" strokeWidth="1" />
      <circle cx="60" cy="27" r="15" fill="url(#snowman-ball)" stroke="#b4c5de" strokeWidth="1" />

      {/* Face. */}
      <circle cx="54.5" cy="24" r="1.8" fill="#1e293b" />
      <circle cx="65.5" cy="24" r="1.8" fill="#1e293b" />
      <path d="M60 28.5 72 31l-12 1.6z" fill="#f97316" />
      <path d="M54 34.5q6 3.5 12 0" stroke="#1e293b" strokeWidth="1.4" />

      {/* Scarf. */}
      <path d="M45 41q15 7 30 0l1 5q-16 7-32 0z" fill="#2563eb" />
      <path d="M67 45l3 15 6-1-2-15z" fill="#1d4ed8" />

      {/* Buttons. */}
      <circle cx="60" cy="54" r="1.9" fill="#1e293b" />
      <circle cx="60" cy="62" r="1.9" fill="#1e293b" />
      <circle cx="60" cy="88" r="2" fill="#1e293b" />
    </svg>
  );
}
