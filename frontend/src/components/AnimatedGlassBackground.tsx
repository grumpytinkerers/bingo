/**
 * Full-viewport iridescent ribbon backdrop for liquid-glass auth surfaces.
 * GPU transforms only; freezes under prefers-reduced-motion.
 */
export function AnimatedGlassBackground() {
  return (
    <div
      className="liquid-glass-bg pointer-events-none absolute inset-0 overflow-hidden"
      aria-hidden="true"
    >
      <div className="absolute inset-0 bg-[#020205]" />
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 1200 800"
        preserveAspectRatio="xMidYMid slice"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <filter id="liquid-glass-blur-lg" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="48" />
          </filter>
          <filter id="liquid-glass-blur-md" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="36" />
          </filter>
          <linearGradient id="ribbon-cobalt" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#2563eb" stopOpacity="0.95" />
            <stop offset="55%" stopColor="#38bdf8" stopOpacity="0.75" />
            <stop offset="100%" stopColor="#2563eb" stopOpacity="0.35" />
          </linearGradient>
          <linearGradient id="ribbon-indigo" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#4f46e5" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0.45" />
          </linearGradient>
          <linearGradient id="ribbon-prism" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.55" />
            <stop offset="45%" stopColor="#fef3c7" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.35" />
          </linearGradient>
        </defs>

        <g className="liquid-ribbon liquid-ribbon-cobalt" filter="url(#liquid-glass-blur-lg)">
          <path
            d="M-80 620 C 180 480, 320 740, 560 580 S 920 420, 1280 640 L 1280 900 L -80 900 Z"
            fill="url(#ribbon-cobalt)"
          />
        </g>

        <g className="liquid-ribbon liquid-ribbon-indigo" filter="url(#liquid-glass-blur-lg)">
          <path
            d="M-120 180 C 140 40, 360 260, 620 140 S 980 40, 1320 220 L 1320 -40 L -120 -40 Z"
            fill="url(#ribbon-indigo)"
          />
        </g>

        <g className="liquid-ribbon liquid-ribbon-prism" filter="url(#liquid-glass-blur-md)">
          <path
            d="M520 -60 C 720 80, 780 220, 980 160 S 1180 40, 1320 120 L 1320 -80 Z"
            fill="url(#ribbon-prism)"
          />
          <ellipse cx="860" cy="120" rx="220" ry="90" fill="#e0f2fe" opacity="0.28" />
        </g>

        <g className="liquid-ribbon liquid-ribbon-amber" filter="url(#liquid-glass-blur-md)">
          <ellipse cx="980" cy="200" rx="140" ry="70" fill="#f59e0b" opacity="0.22" />
          <ellipse cx="720" cy="90" rx="100" ry="50" fill="#fef3c7" opacity="0.18" />
        </g>
      </svg>
    </div>
  );
}
