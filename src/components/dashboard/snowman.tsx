/**
 * A small snowman standing in the greeting card's empty right side (owner
 * 2026-12-03), sunk into a drift. Drawn to read as packed snow rather than
 * clip art: slightly squashed, overlapping balls lit from the upper left with
 * a cool shadow side, a faint wobble on every edge, soft contact shadows
 * where they meet, pebble coal for the face and buttons, a tapered carrot,
 * forked twig arms and a knitted scarf in the app's primary blue that wraps
 * the neck. Decorative only.
 */
export function Snowman({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 150 170"
      className={className}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        <radialGradient id="sm-snow" cx="0.5" cy="0.5" r="0.62" fx="0.32" fy="0.28">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.55" stopColor="#f4f8fe" />
          <stop offset="0.85" stopColor="#dde7f5" />
          <stop offset="1" stopColor="#c3d3ea" />
        </radialGradient>
        <linearGradient id="sm-shade" x1="0.2" y1="0.15" x2="0.85" y2="0.95">
          <stop offset="0.45" stopColor="#7d97c4" stopOpacity="0" />
          <stop offset="1" stopColor="#7d97c4" stopOpacity="0.32" />
        </linearGradient>
        <radialGradient id="sm-contact" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#6b86b3" stopOpacity="0.35" />
          <stop offset="1" stopColor="#6b86b3" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="sm-drift" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#d6e2f2" />
        </linearGradient>
        <linearGradient id="sm-carrot" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ea580c" />
          <stop offset="1" stopColor="#fb923c" />
        </linearGradient>
        <linearGradient id="sm-scarf" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3b82f6" />
          <stop offset="1" stopColor="#1d4ed8" />
        </linearGradient>
        {/* Hand-packed snow: a faint wobble on every edge. */}
        <filter id="sm-packed" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="7" />
          <feDisplacementMap in="SourceGraphic" scale="2.6" />
        </filter>
      </defs>

      {/* Twig arms, behind the body: a main stick with a fork near the end. */}
      <g stroke="#6b4a2f">
        <path d="M52 84 C42 78 33 72 22 62" strokeWidth="2.6" />
        <path d="M30 69 C27 63 26 60 27 55" strokeWidth="1.6" />
        <path d="M24 64 C19 63 16 62 13 60" strokeWidth="1.4" />
        <path d="M98 86 C108 80 116 72 126 60" strokeWidth="2.6" />
        <path d="M118 70 C123 68 126 66 129 67" strokeWidth="1.5" />
        <path d="M124 63 C124 58 126 55 128 52" strokeWidth="1.4" />
      </g>

      {/* Body: three packed balls, each lit from the upper left with a cool
          shadow side, and a soft contact shadow where one rests on the next. */}
      <g filter="url(#sm-packed)" stroke="#bccde6" strokeWidth="0.8">
        <ellipse cx="75" cy="128" rx="35" ry="30" fill="url(#sm-snow)" />
        <ellipse cx="75" cy="128" rx="35" ry="30" fill="url(#sm-shade)" stroke="none" />
        <ellipse cx="77" cy="102" rx="24" ry="7" fill="url(#sm-contact)" stroke="none" />
        <ellipse cx="75" cy="84" rx="25" ry="23" transform="rotate(-5 75 84)" fill="url(#sm-snow)" />
        <ellipse
          cx="75"
          cy="84"
          rx="25"
          ry="23"
          transform="rotate(-5 75 84)"
          fill="url(#sm-shade)"
          stroke="none"
        />
        <ellipse cx="76" cy="63" rx="16" ry="5" fill="url(#sm-contact)" stroke="none" />
        <ellipse cx="74" cy="46" rx="18" ry="17" transform="rotate(6 74 46)" fill="url(#sm-snow)" />
        <ellipse
          cx="74"
          cy="46"
          rx="18"
          ry="17"
          transform="rotate(6 74 46)"
          fill="url(#sm-shade)"
          stroke="none"
        />
      </g>

      {/* Drift in front, hiding where the base meets the ground, with the
          snowman's shadow falling on it. */}
      <path
        d="M4 169 C9 160 18 156 30 156 C38 150 46 147 56 148 C64 145 72 146 80 145 C90 144 98 147 106 147 C116 146 126 151 132 155 C140 157 145 162 147 169 Z"
        fill="url(#sm-drift)"
        stroke="#c9d7ec"
        strokeWidth="0.8"
      />
      <path
        d="M48 150 C60 146 92 145 104 149 C94 152 62 153 48 150 Z"
        fill="#7d97c4"
        opacity="0.2"
      />

      {/* Scarf wrapped round the neck: its shadow on the body, the loop
          bulging over the chest, knit ridges, a knot to one side and a tail
          that hangs over the body. */}
      <path
        d="M55 64 C60 70 90 71 95 62 C95 70 92 76 75 77 C60 76 55 72 55 64 Z"
        fill="#5b8ad6"
        opacity="0.35"
      />
      <path
        d="M54 60 C60 67 89 68 96 58 C97 62 96 66 94 68 C86 76 63 76 55 68 C53 66 53 63 54 60 Z"
        fill="url(#sm-scarf)"
      />
      <g stroke="#93c5fd" strokeWidth="0.8" opacity="0.65">
        <path d="M59 66 C59 68 59.5 70 60.5 71.5" />
        <path d="M65 68 L65 73" />
        <path d="M71 69 L71 74" />
        <path d="M77 69 L77 74" />
        <path d="M83 68 L83.3 73" />
      </g>
      <path d="M86 71 C87 78 86 86 83 93 L90 95 C93 87 93 78 91 70 Z" fill="url(#sm-scarf)" />
      <path d="M90.5 72 C92 78 91.5 84 90 90" stroke="#1e40af" strokeWidth="0.8" opacity="0.6" />
      <ellipse cx="88" cy="69" rx="4.6" ry="4" fill="#1d4ed8" />
      <g stroke="#1e40af" strokeWidth="1.1">
        <path d="M83.6 93.5 L82.6 97.5" />
        <path d="M86.2 94.2 L85.8 98.5" />
        <path d="M88.8 94.8 L89 99" />
      </g>

      {/* Coal eyes, each a slightly different pebble. */}
      <ellipse cx="67.5" cy="42" rx="2.3" ry="2.6" transform="rotate(-12 67.5 42)" fill="#1f2937" />
      <ellipse cx="79" cy="43" rx="2.5" ry="2.2" transform="rotate(10 79 43)" fill="#1f2937" />
      <circle cx="66.8" cy="41.2" r="0.6" fill="#ffffff" opacity="0.6" />
      <circle cx="78.3" cy="42.2" r="0.6" fill="#ffffff" opacity="0.6" />

      {/* Carrot nose: tapered and a touch crooked, with growth rings. */}
      <path
        d="M73 47.5 C80 47 90 48.5 99 51.5 C90 52.4 80 52.4 73.5 51.5 Z"
        fill="url(#sm-carrot)"
      />
      <g stroke="#c2410c" strokeWidth="0.7" opacity="0.8">
        <path d="M80 48 L80.5 51.8" />
        <path d="M86 48.8 L86.3 51.9" />
      </g>

      {/* Coal smile. */}
      <g fill="#1f2937">
        <circle cx="64.5" cy="53.5" r="1.1" />
        <circle cx="68" cy="56" r="1.2" />
        <circle cx="72" cy="57.2" r="1.1" />
        <circle cx="76.2" cy="57" r="1.2" />
        <circle cx="80" cy="55.2" r="1.05" />
      </g>

      {/* Coal buttons. */}
      <ellipse cx="73" cy="82" rx="2.3" ry="2.1" transform="rotate(20 73 82)" fill="#1f2937" />
      <ellipse cx="73.6" cy="92" rx="2.1" ry="2.4" fill="#1f2937" />
      <ellipse cx="74.5" cy="118" rx="2.4" ry="2.2" transform="rotate(-15 74.5 118)" fill="#1f2937" />
    </svg>
  );
}
