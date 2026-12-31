import { describe as group, expect, it } from 'vitest';
import { describe, parseLine } from './parse';

const THURSDAY = new Date('2027-03-18T09:00:00+05:30');
const read = (line: string, now = THURSDAY) => {
  const { title, date, start, repeat } = parseLine(line, now);
  return { title, date, start, repeat };
};
const at = (hour: number, minute = 0) => hour * 60 + minute;
const once = (title: string, date: string | null, start: number | null = null) => ({ title, date, start, repeat: null });

group('every line in the Clear your head table', () => {
  it.each([
    ['call plumber friday 11am', once('Call plumber', '2027-03-19', at(11)), 'Tomorrow, 11:00 am'],
    ['gym every monday 7pm', { title: 'Gym', date: '2027-03-22', start: at(19), repeat: [0] }, 'Every Monday, 7:00 pm, from Mon 22 March'],
    ['rent 1 april', once('Rent', '2027-04-01'), 'Thu 1 April'],
    ['call mom at 6', once('Call mom', '2027-03-18', at(18)), 'Today, 6:00 pm'],
    ['buy flowers', once('Buy flowers', null), 'No date'],
  ])('%s', (line, expected, words) => {
    expect(read(line)).toEqual(expected);
    expect(describe(parseLine(line, THURSDAY), '2027-03-18')).toBe(words);
  });
});

it('reads the example in the add box', () => {
  expect(read('Dentist tomorrow 3pm')).toEqual(once('Dentist', '2027-03-19', at(15)));
});

group('days', () => {
  const FRIDAY = new Date('2027-03-19T12:00:00+05:30');
  it.each([
    ['call plumber friday', '2027-03-19'],
    ['call plumber friday 3pm', '2027-03-19'],
    ['call plumber friday 12pm', '2027-03-19'],
    ['call plumber friday 11am', '2027-03-26'],
  ])('typed on a Friday at noon: %s is %s', (line, date) => expect(read(line, FRIDAY).date).toBe(date));

  it.each([
    ['call mom at 6', once('Call mom', '2027-03-19', at(18))],
    ['call mom today at 6', once('Call mom', '2027-03-18', at(18))],
  ])('at 8 pm, "%s" with the time gone', (line, expected) => {
    expect(read(line, new Date('2027-03-18T20:00:00+05:30'))).toEqual(expected);
  });

  it.each([
    ['pay rent on 1st April', once('Pay rent', '2027-04-01')],
    ['pay rent April 1', once('Pay rent', '2027-04-01')],
    ['taxes 1 march', once('Taxes', '2028-03-01')],
    ['party 18 march', once('Party', '2027-03-18')],
    ['leap 29 feb', once('Leap', '2028-02-29')],
    ['trip 5 may 2029', once('Trip', '2029-05-05')],
    ['odd 31 april', once('Odd 31 april', null)],
    ['book flights day after tomorrow', once('Book flights', '2027-03-20')],
    ['review next monday', once('Review', '2027-03-22')],
    ['review next friday', once('Review', '2027-03-26')],
    ['lunch sat 1pm', once('Lunch', '2027-03-20', at(13))],
    ['buy sun cream', once('Buy sun cream', null)],
    ['dinner tonight at 9', once('Dinner', '2027-03-18', at(21))],
  ])('%s', (line, expected) => expect(read(line)).toEqual(expected));

  it('uses India time just after midnight', () => {
    expect(read('milk tomorrow', new Date('2027-03-19T00:15:00+05:30')).date).toBe('2027-03-20');
    expect(read('milk tomorrow', new Date('2027-03-18T23:45:00+05:30')).date).toBe('2027-03-19');
  });
});

group('times', () => {
  it.each([
    ['1', 13], ['6', 18], ['7', 19], ['8', 8], ['11', 11], ['12', 12], ['14', 14],
  ])('with no am or pm, "at %s" is %i:00', (typed, hour) => expect(read(`x tomorrow at ${typed}`).start).toBe(at(hour)));

  it.each([
    ['call 11:30am', at(11, 30)], ['call 11.30 am', at(11, 30)], ['call 5 p.m.', at(17)], ['call 12am tomorrow', 0],
    ['call 18:45', at(18, 45)], ['call 07:30 tomorrow', at(7, 30)], ['call 7:30', at(19, 30)], ['lunch at noon', at(12)],
    ['run tomorrow morning at 7', at(7)], ['Morning run 7:30 tomorrow', at(7, 30)],
  ])('%s', (line, start) => expect(read(line).start).toBe(start));

  it('leaves plain numbers alone', () => {
    expect(read('buy 6 eggs')).toEqual(once('Buy 6 eggs', null));
    expect(read('look at 3 flats')).toEqual(once('Look at 3 flats', null));
  });

  it('reads how long something takes', () => {
    expect(parseLine('run tomorrow 7am for 45 min', THURSDAY)).toMatchObject({ title: 'Run', length: 45 });
    expect(parseLine('study at 5 for an hour', THURSDAY)).toMatchObject({ title: 'Study', length: 60 });
    expect(parseLine('call 3-4:30pm', THURSDAY)).toMatchObject({ title: 'Call', start: at(15), length: 90 });
    expect(parseLine('call 11-1pm', THURSDAY)).toMatchObject({ title: 'Call', start: at(11), length: 120 });
    expect(parseLine('buy flowers', THURSDAY).length).toBe(30);
  });
});

group('repeats', () => {
  it.each([
    ['vitamins every day 8am', [0, 1, 2, 3, 4, 5, 6], '2027-03-19'],
    ['vitamins every day 10am', [0, 1, 2, 3, 4, 5, 6], '2027-03-18'],
    ['standup weekdays 10am', [0, 1, 2, 3, 4], '2027-03-18'],
    ['gym every mon, wed and fri', [0, 2, 4], '2027-03-19'],
    ['class on tuesdays and thursdays', [1, 3], '2027-03-18'],
    ['laundry every weekend', [5, 6], '2027-03-20'],
  ])('%s', (line, repeat, date) => expect(read(line)).toMatchObject({ repeat, date }));
});

it('keeps the words when a line is only a day or time', () => {
  expect(read('friday 3pm')).toEqual(once('Friday 3pm', null));
});

it('guesses an area from a short word list, and otherwise says Life', () => {
  const area = (line: string) => parseLine(line, THURSDAY).area;
  expect([area('gym every monday'), area('read tomorrow'), area('client meeting 3pm'), area('call plumber')]).toEqual(['body', 'mind', 'work', 'life']);
});
