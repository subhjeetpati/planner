import { describe, expect, it } from 'vitest';
import { dayKey, dayOfYear, daysInYear, formatDay, formatWeekday, formatLength, formatRepeat, formatTime, greeting, isDay, addDays, monthDays, relativeDay, weekday, yearProgress } from './dates';

// `npm test` sets TZ=Asia/Kolkata, so these run as if on a phone in India.
describe('days near midnight in India', () => {
  it('runs in India time', () => {
    expect(new Date('2027-03-18T00:00:00Z').getTimezoneOffset()).toBe(-330);
  });

  it('keeps 11:45 pm on the same day', () => {
    expect(dayKey(new Date('2027-03-18T23:45:00+05:30'))).toBe('2027-03-18');
  });

  it('puts 12:15 am on the new day, though it is still the day before in UTC', () => {
    const moment = new Date('2027-03-19T00:15:00+05:30');
    expect(moment.toISOString().slice(0, 10)).toBe('2027-03-18');
    expect(dayKey(moment)).toBe('2027-03-19');
  });

  it('changes year at local midnight', () => {
    expect(dayKey(new Date('2026-12-31T23:59:59+05:30'))).toBe('2026-12-31');
    expect(dayKey(new Date('2027-01-01T00:00:00+05:30'))).toBe('2027-01-01');
  });
});

describe('the year', () => {
  it('matches the drawn screen: 18 March 2027 is a Thursday, day 77 of 365', () => {
    expect(dayOfYear('2027-03-18')).toBe(77);
    expect(daysInYear(2027)).toBe(365);
    expect(formatDay('2027-03-18')).toBe('18 March');
    expect(formatWeekday('2027-03-18')).toBe('Thursday');
  });

  it('knows leap years', () => {
    expect(daysInYear(2028)).toBe(366);
    expect(dayOfYear('2028-12-31')).toBe(366);
  });

  it('runs from 0 on 1 January to 1 on 31 December', () => {
    expect(yearProgress('2027-01-01')).toBe(0);
    expect(yearProgress('2027-12-31')).toBe(1);
    expect(yearProgress('2028-12-31')).toBe(1);
  });

  it('rejects anything that is not a day', () => {
    expect(() => dayOfYear('18 March')).toThrow();
  });
});

it('greets by the local hour', () => {
  const at = (hour: number) => greeting(new Date(2027, 2, 18, hour));
  expect([at(3), at(4), at(11), at(12), at(16), at(17), at(23)]).toEqual([
    'Good evening', 'Good morning', 'Good morning', 'Good afternoon', 'Good afternoon', 'Good evening', 'Good evening',
  ]);
});

it('counts days across months, leap days and years', () => {
  expect([addDays('2027-02-28', 1), addDays('2028-02-28', 1), addDays('2027-01-01', -1)]).toEqual(['2027-03-01', '2028-02-29', '2026-12-31']);
  expect([monthDays('2028-02-10').length, weekday('2027-03-18'), weekday('2027-03-21')]).toEqual([29, 3, 6]);
  expect([isDay('2027-02-30'), isDay('2027-02-28'), isDay('nope'), isDay(null)]).toEqual([false, true, false, false]);
});

it('writes days, times and repeats in plain words', () => {
  const near = (day: string) => relativeDay(day, '2027-03-18');
  expect([near('2027-03-18'), near('2027-03-19'), near('2027-03-17'), near('2027-03-22'), near('2028-01-01')]).toEqual(['Today', 'Tomorrow', 'Yesterday', 'Mon 22 March', 'Sat 1 January 2028']);
  expect([0, 720, 1140, 675].map(formatTime)).toEqual(['12:00 am', '12:00 pm', '7:00 pm', '11:15 am']);
  expect([30, 60, 90].map(formatLength)).toEqual(['30 min', '1 h', '1 h 30 min']);
  expect([[0], [0, 2, 4], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4, 5, 6]].map(formatRepeat)).toEqual(['Every Monday', 'Every Mon, Wed and Fri', 'Weekdays', 'Every day']);
});
