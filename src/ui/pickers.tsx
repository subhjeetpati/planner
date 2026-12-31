import { WEEKDAYS } from '../lib/dates';
import { AREAS, AREA_NAMES, type Area } from '../lib/types';

export function AreaPicker({ value, onChange }: { value: Area; onChange: (area: Area) => void }) {
  return (
    <div className="choices areas" role="group" aria-label="Area">
      {AREAS.map((area) => (
        <button key={area} type="button" aria-pressed={area === value} style={{ '--area': `var(--${area})` }} onClick={() => onChange(area)}>
          {AREA_NAMES[area]}
        </button>
      ))}
    </div>
  );
}

export function WeekdayPicker({ label, value, area, onChange }: { label: string; value: readonly number[]; area: Area; onChange: (days: number[]) => void }) {
  return (
    <div className="choices weekdays" role="group" aria-label={label} style={{ '--area': `var(--${area})` }}>
      {WEEKDAYS.map((name, day) => (
        <button
          key={name}
          type="button"
          aria-label={name}
          aria-pressed={value.includes(day)}
          onClick={() => onChange(value.includes(day) ? value.filter((d) => d !== day) : [...value, day].sort((a, b) => a - b))}
        >
          {name[0]}
        </button>
      ))}
    </div>
  );
}
