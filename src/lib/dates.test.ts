import { describe, expect, it } from 'vitest';
import { dayKey, dayOfYear, daysInYear, formatDay, formatWeekday, greeting, untilMidnight, yearProgress } from './dates';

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

  it('counts down to local midnight', () => {
    expect(untilMidnight(new Date('2027-03-18T23:45:00+05:30'))).toBe(15 * 60_000);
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
