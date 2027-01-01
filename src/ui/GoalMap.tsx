import type { ReactNode } from 'react';
import type { Area } from '../lib/types';

/** A place on a map, in pixels of the drawn one, which is 390 wide. */
type Place = readonly [x: number, y: number];
export interface Layout {
  height: number;
  centre: Place;
  /** Where things go when there are one, two, three of them and so on. */
  places: readonly (readonly Place[])[];
}

/** Five are as drawn. */
export const GOALS_LAYOUT: Layout = {
  height: 490,
  centre: [195, 264],
  places: [
    [[195, 92]],
    [[195, 92], [195, 436]],
    [[195, 92], [300, 384], [90, 384]],
    [[95, 139], [295, 139], [295, 389], [95, 389]],
    [[195, 92], [318, 226], [276, 424], [98, 424], [70, 226]],
  ],
};

/** Six are as drawn. Clockwise, in the order of the steps. */
export const STEPS_LAYOUT: Layout = {
  height: 480,
  centre: [195, 240],
  places: [
    [[195, 64]],
    [[195, 64], [195, 416]],
    [[195, 64], [318, 330], [72, 330]],
    [[72, 150], [318, 150], [318, 330], [72, 330]],
    [[195, 64], [318, 150], [318, 330], [72, 330], [72, 150]],
    [[195, 64], [318, 150], [318, 330], [195, 416], [72, 330], [72, 150]],
    [[195, 64], [318, 150], [318, 350], [261, 440], [129, 440], [72, 350], [72, 150]],
    [[129, 40], [261, 40], [318, 130], [318, 350], [261, 440], [129, 440], [72, 350], [72, 130]],
  ],
};

/** Before there is anything to go around it. */
export const ONLY_CENTRE: Layout = { height: 168, centre: [195, 84], places: [] };

interface Item {
  id: string;
  content: ReactNode;
}

/** Things around a centre, joined to it by dotted lines. Places are in percent, so it grows with the screen. */
export function GoalMap({ layout, centre, items, label, area, from }: { layout: Layout; centre: ReactNode; items: Item[]; label: string; area?: Area; from?: { x: string; y: string } }) {
  const places = layout.places[items.length - 1] ?? [];
  const at = ([x, y]: Place) => ({ '--x': `${(x / 390) * 100}%`, '--y': `${(y / layout.height) * 100}%` });
  const middle = at(layout.centre);
  return (
    <div className="map" style={{ '--height': `${layout.height}px`, ...(area && { '--area': `var(--${area})` }) }}>
      <svg aria-hidden="true">
        {places.map((place) => <line key={place.join()} x1={middle['--x']} y1={middle['--y']} x2={at(place)['--x']} y2={at(place)['--y']} />)}
      </svg>
      <div className={from ? 'at centre arriving' : 'at centre'} style={{ ...middle, ...(from && { '--from-x': from.x, '--from-y': from.y }) }}>{centre}</div>
      <ul aria-label={label}>
        {items.map((item, i) => <li key={item.id} className="at" style={at(places[i]!)}>{item.content}</li>)}
      </ul>
    </div>
  );
}

export const placeOf = (layout: Layout, count: number, index: number) => {
  const [x, y] = layout.places[count - 1]![index]!;
  return { x: `${(x / 390) * 100}%`, y: `${(y / layout.height) * 100}%` };
};
