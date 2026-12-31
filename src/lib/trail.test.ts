import { expect, it } from 'vitest';
import { yearProgress } from './dates';
import { trailPoint } from './trail';

const on = (day: string) => trailPoint(yearProgress(day));

it('starts at the trailhead and ends at the summit flag', () => {
  expect(on('2027-01-01')).toEqual({ x: 96, y: 248 });
  const top = on('2027-12-31');
  expect(top.x).toBeCloseTo(236);
  expect(top.y).toBeCloseTo(97);
});

it('stands about where the drawn screen puts it on 18 March', () => {
  const { x, y } = on('2027-03-18');
  expect(Math.hypot(x - 126, y - 221)).toBeLessThan(6);
});

it('climbs a little every day', () => {
  let previous = Infinity;
  for (let day = 0; day < 365; day++) {
    const { y } = trailPoint(day / 364);
    expect(y).toBeLessThan(previous);
    previous = y;
  }
});

it('stays on the trail when given something out of range', () => {
  expect(trailPoint(-1)).toEqual(trailPoint(0));
  expect(trailPoint(2)).toEqual(trailPoint(1));
});
