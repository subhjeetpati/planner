import { SNOW_PATH, TRAIL_PATH, trailPoint } from '../lib/trail';

/**
 * The year as a mountain at dusk. The scene is 390 x 262 and always fully in view;
 * sky and ridges carry on past its left edge and top to fill wider screens and the notch.
 */
export function Mountain({ progress }: { progress: number }) {
  const marker = trailPoint(progress);
  return (
    <svg viewBox="0 0 390 262" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
      <defs>
        <linearGradient id="dusk" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="250">
          <stop offset="0" stopColor="var(--dusk-top)" />
          <stop offset="1" stopColor="var(--dusk-bottom)" />
        </linearGradient>
      </defs>
      <rect x="-2400" y="-400" width="2830" height="700" fill="url(#dusk)" />
      <circle cx="292" cy="128" r="34" fill="var(--marigold)" />
      <path
        fill="var(--ridge-far)"
        d="M-2400 292V206L-2290 168-2180 200-2060 158-1950 196-1830 164-1720 204-1590 156-1480 192-1370 162-1250 200-1130 158-1010 194-900 166-780 202-660 160-560 190-450 158-350 196-250 162-160 194-70 156 0 190 58 142 104 172 168 112 226 166 282 134 340 176 390 146 430 170V292Z"
      />
      <path
        fill="var(--ridge-near)"
        d="M-2400 292V238L-2240 206-2080 236-1900 204-1740 238-1560 208-1400 236-1220 202-1060 238-880 206-720 234-540 200-400 236-260 204-130 238-50 206 0 226 70 176 128 214 236 96 300 172 334 156 390 208 430 232V292Z"
      />
      <path fill="var(--ridge-shade)" d="M236 96 300 172 334 156 390 208 430 232V292H262L246 220 254 160Z" />
      <path fill="var(--cream)" d="M236 96 214 120 228 126 238 118 250 128 261 126Z" />
      <path
        fill="var(--ground)"
        d="M-2400 292V258C-2100 236-1900 262-1600 246-1300 230-1100 264-800 248-560 236-400 262-240 250-140 242-80 262 0 262 70 232 130 252 200 240 270 228 330 246 390 226L430 218V300H-2400Z"
      />
      <g fill="none" strokeWidth="2.5" strokeDasharray="1 7" strokeLinecap="round">
        <path d={TRAIL_PATH} stroke="var(--cream)" />
        <path d={SNOW_PATH} stroke="var(--ridge-shade)" />
      </g>
      <path d="M236 96V74L254 81 236 88" fill="var(--coral)" stroke="var(--cream)" strokeWidth="2" strokeLinejoin="round" />
      <circle cx={marker.x} cy={marker.y} r="8" fill="var(--marigold)" stroke="var(--ground)" strokeWidth="3" />
    </svg>
  );
}
