const RADIUS = 45;
const AROUND = 2 * Math.PI * RADIUS;

/** The day's percent, or null when nothing was due. The text beside it says the same, so screen readers skip this. */
export function Ring({ percent }: { percent: number | null }) {
  const share = (percent ?? 0) / 100;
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
      <b>{percent === null ? '–' : `${percent}%`}</b>
    </div>
  );
}
