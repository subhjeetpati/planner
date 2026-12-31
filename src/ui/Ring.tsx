const RADIUS = 45;
const AROUND = 2 * Math.PI * RADIUS;

/** Share done, from 0 to 1. The text beside it says the same thing, so it is hidden from screen readers. */
export function Ring({ share }: { share: number }) {
  return (
    <div className="ring" aria-hidden="true">
      <svg width="104" height="104" viewBox="0 0 104 104" fill="none" strokeWidth="11">
        <circle cx="52" cy="52" r={RADIUS} stroke="var(--track)" />
        <circle
          className="fill"
          cx="52"
          cy="52"
          r={RADIUS}
          stroke="var(--marigold)"
          strokeLinecap={share > 0 ? 'round' : 'butt'}
          strokeDasharray={AROUND}
          strokeDashoffset={AROUND * (1 - share)}
          transform="rotate(-90 52 52)"
        />
      </svg>
      <b>{Math.round(share * 100)}%</b>
    </div>
  );
}
