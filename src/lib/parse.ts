import { addDays, dayKey, daysBetween, formatRepeat, formatTime, isDay, minutesOf, relativeDay, weekday, yearOf, type DayKey } from './dates';
import { DEFAULT_LENGTH } from './tasks';
import type { Area } from './types';

/** What a typed line means. Plain rules, no AI. */
export interface Parsed {
  title: string;
  area: Area;
  /** The day it lands on, or the first day it repeats from. Null when no day or time was typed. */
  date: DayKey | null;
  /** Whether a day was typed, rather than worked out from a time. */
  dayTyped: boolean;
  start: number | null;
  length: number;
  repeat: number[] | null;
}

const FULL_DAY = '(?:mon|tues|wednes|thurs|fri|satur|sun)day';
const SHORT_DAY = '(?:mon|tues?|weds?|thu(?:rs?)?|fri|sat|sun)';
const ANY_DAY = `(?:${FULL_DAY}s?|${SHORT_DAY})`;
const AND = '(?:\\s*,\\s*(?:and\\s+)?|\\s*&\\s*|\\s+and\\s+)';
const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const PART = '(?:\\s+(morning|afternoon|evening|night))?';
const LEAD = '(?:\\b(?:on|by|from)\\s+)?';
// Where a phrase was taken out. Lets "at 6" be read as a time next to a day, but not in "at 6 shops".
const GAP = '\u0001';

const DAY_NUMBER = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const dayNumber = (word: string) => DAY_NUMBER.indexOf(word.slice(0, 3).toLowerCase());
const monthNumber = (word: string) => MONTHS.indexOf(word.slice(0, 3).toLowerCase()) + 1;

const AREA_WORDS: [Area, RegExp][] = [
  ['body', /\b(gym|run|running|jog|walk|yoga|pilates|workout|exercise|swim|swimming|stretch|stretching|cycling|bike|hike|physio|doctor|dentist|football|cricket|badminton|tennis)\b/i],
  ['mind', /\b(read|reading|journal|journaling|meditate|meditation|study|revise|learn|therapy|breathing|language)\b/i],
  ['work', /\b(work|meeting|standup|client|email|emails|invoice|report|presentation|slides|deadline|portfolio|interview|project|office)\b/i],
];

/** A first guess from a short word list. Anything else is Life. */
export const guessArea = (title: string): Area => AREA_WORDS.find(([, words]) => words.test(title))?.[0] ?? 'life';

export function parseLine(line: string, now: Date): Parsed {
  const today = dayKey(now);
  let rest = line.trim();
  const take = (pattern: string): RegExpExecArray | null => {
    const match = new RegExp(pattern, 'i').exec(rest);
    if (match) rest = `${rest.slice(0, match.index)} ${GAP} ${rest.slice(match.index + match[0].length)}`;
    return match;
  };

  let length = DEFAULT_LENGTH;
  let part: string | undefined;
  let repeat: number[] | null = null;
  let day: DayKey | null = null;
  /** A weekday name or a repeat, which can roll on to the next one when its time has passed. */
  let weekdays: number[] | null = null;

  const lasts = take('\\bfor\\s+(an?|half\\s+an|\\d+(?:\\.\\d+)?)\\s*(h|hrs?|hours?|m|mins?|minutes?)\\b');
  if (lasts) {
    const amount = /^half/i.test(lasts[1]!) ? 0.5 : /^a/i.test(lasts[1]!) ? 1 : Number(lasts[1]);
    length = Math.min(1440, Math.max(5, Math.round(amount * (/^h/i.test(lasts[2]!) ? 60 : 1))));
  }

  let match: RegExpExecArray | null;
  if ((match = take(`\\b(?:every\\s?day)\\b${PART}`))) {
    repeat = [0, 1, 2, 3, 4, 5, 6];
    part = match[1];
  } else if ((match = take(`\\b(?:every\\s+weekday|on\\s+weekdays|weekdays)\\b${PART}`))) {
    repeat = [0, 1, 2, 3, 4];
    part = match[1];
  } else if ((match = take(`\\b(?:every\\s+weekend|on\\s+weekends|weekends)\\b${PART}`))) {
    repeat = [5, 6];
    part = match[1];
  } else if (
    (match = take(`\\bevery\\s+(${ANY_DAY}(?:${AND}${ANY_DAY})*)\\b${PART}`)) ??
    (match = take(`${LEAD}\\b(${FULL_DAY}s(?:${AND}${FULL_DAY}s)*)\\b${PART}`))
  ) {
    const named = match[1]!.match(new RegExp(ANY_DAY, 'gi')) ?? [];
    repeat = [...new Set(named.map(dayNumber))].sort((a, b) => a - b);
    part = match[2];
  }
  if (repeat) weekdays = repeat;

  if (!repeat) {
    if ((match = take(`${LEAD}\\bday after tomorrow\\b${PART}`))) {
      day = addDays(today, 2);
      part = match[1];
    } else if ((match = take(`${LEAD}\\b(?:tomorrow|tmrw|tmr)\\b${PART}`))) {
      day = addDays(today, 1);
      part = match[1];
    } else if ((match = take('\\btonight\\b'))) {
      day = today;
      part = 'night';
    } else if ((match = take(`${LEAD}\\b(?:today|this(?=\\s+(?:morning|afternoon|evening)\\b))${PART}\\b`))) {
      day = today;
      part = match[1];
    } else if ((day = takeDate())) {
      // "1 April" or "April 1st", with or without a year.
    } else if (
      (match = take(`${LEAD}\\b(?:(next|this|coming)\\s+)?(${FULL_DAY})\\b${PART}`)) ??
      // Short names are also words ("sun cream", "sat down"), so they need company.
      (match = take(`\\b(?:(next)|on|by|this|coming)\\s+(${SHORT_DAY})\\b${PART}`)) ??
      (match = take(`\\b()(${SHORT_DAY})\\b${PART}(?=\\s*(?:$|,|at\\s+\\d|\\d{1,2}(?:[:.]\\d{2})?\\s*(?:am|pm)|\\d{1,2}:\\d{2}))`))
    ) {
      const wanted = dayNumber(match[2]!);
      part = match[3];
      // "Next Friday" is the one in next week. Plain "Friday" is the first to come.
      if (match[1]?.toLowerCase() === 'next') day = addDays(today, 7 - weekday(today) + wanted);
      else weekdays = [wanted];
    }
  }

  function takeDate(): DayKey | null {
    const before = rest;
    const dayFirst = take(`${LEAD}\\b(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}\\b(?:,?\\s+(20\\d{2})\\b)?`);
    const found = dayFirst ?? take(`${LEAD}\\b${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?![:.]\\d|\\s*(?:am|pm)\\b)(?:,?\\s+(20\\d{2})\\b)?`);
    if (!found) return null;
    const [date, month] = dayFirst ? [found[1]!, found[2]!] : [found[2]!, found[1]!];
    const inYear = (year: number) => `${year}-${String(monthNumber(month)).padStart(2, '0')}-${date.padStart(2, '0')}`;
    const typedYear = found[3] ? Number(found[3]) : null;
    // 29 February can be up to eight years off.
    for (let year = typedYear ?? yearOf(today); year <= (typedYear ?? yearOf(today) + 8); year++) {
      const key = inYear(year);
      if (isDay(key) && (typedYear || key >= today)) return key;
    }
    rest = before; // "31 April" isn't a day, so leave the words alone.
    return null;
  }

  part ??= take('\\b(?:in\\s+the|at)\\s+(morning|afternoon|evening|night)\\b')?.[1];
  // "Morning run 7:30" keeps its name, but does say which half of the day.
  part ??= /\b(morning|afternoon|evening|night)\b/i.exec(rest)?.[1];
  const start = takeTime();

  function takeTime(): number | null {
    const at = '(?:\\b(?:at|from|by)\\s+)?\\b';
    const clock = '(\\d{1,2})(?:[:.]([0-5]\\d))?';
    const half = '([ap])\\.?m\\b\\.?';
    const minutes = (hour: string, minute: string | undefined, ap: string | undefined): number | null => {
      let h = Number(hour);
      if (ap) {
        if (h < 1 || h > 12) return null;
        h = (h % 12) + (ap.toLowerCase() === 'p' ? 12 : 0);
      } else if (h > 23) {
        return null;
      } else if (h >= 1 && h <= 12 && !hour.startsWith('0')) {
        const early = part?.toLowerCase() === 'morning';
        const late = !!part && !early;
        // With nothing to go on, 1 to 7 is afternoon and 8 to 11 is morning.
        if (early) h %= 12;
        else if (h !== 12 && (late || h <= 7)) h += 12;
      }
      return h * 60 + Number(minute ?? 0);
    };

    const before = rest;
    const span = take(`${at}${clock}\\s*(?:${half})?\\s*(?:-|–|to|till|until)\\s*${clock}\\s*${half}`);
    if (span) {
      const end = minutes(span[4]!, span[5], span[6]);
      // In "11-1pm" the start can't share the pm.
      const begin = [span[3] ?? span[6], span[3] ?? 'a'].map((ap) => minutes(span[1]!, span[2], ap)).find((b) => b !== null && end !== null && b < end);
      if (begin != null && end !== null) {
        length = end - begin;
        return begin;
      }
      rest = before;
    }
    const time =
      take(`${at}${clock}\\s*${half}`) ??
      take(`${at}(\\d{1,2}):([0-5]\\d)\\b`) ??
      take(`(?<!\\blook(?:ing)?\\s)\\bat\\s+${clock}(?:\\s*o'?clock)?(?![\\d%:])\\b`);
    if (time) {
      const found = minutes(time[1]!, time[2], time[3]);
      if (found !== null) return found;
      rest = before;
    }
    return take(`${at}(?:noon|midday)\\b`) ? 720 : null;
  }

  const passed = start !== null && start < minutesOf(now);
  const dayTyped = day !== null || weekdays !== null;
  if (weekdays) {
    const from = weekdays.includes(weekday(today)) && passed ? addDays(today, 1) : today;
    day = from;
    while (!weekdays.includes(weekday(day))) day = addDays(day, 1);
  } else if (!day && start !== null) {
    day = passed ? addDays(today, 1) : today;
  }

  const tidy = rest
    .replaceAll(GAP, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:])/g, '$1')
    .replace(/^[\s,;:-]+|[\s,;:-]+$/g, '')
    .replace(/\s+(?:on|at|by|from|every)$/i, '');
  if (!tidy) return { title: capital(line.trim()), area: guessArea(line), date: null, dayTyped: false, start: null, length: DEFAULT_LENGTH, repeat: null };
  return { title: capital(tidy), area: guessArea(tidy), date: day, dayTyped, start, length, repeat };
}

/** Clear your head: one thought per line, with any bullet in front left out. */
export const readThoughts = (text: string, now: Date): Parsed[] =>
  text.split('\n').map((line) => line.replace(/^\s*[-*•–]\s+/, '').trim()).filter(Boolean).map((line) => parseLine(line, now));

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "Tomorrow, 3:00 pm" or "Every Monday, 7:00 pm", and when it starts if that isn't the next one to come. */
export function describe({ date, start, repeat }: Pick<Parsed, 'date' | 'start' | 'repeat'>, today: DayKey): string {
  if (!date) return 'No date';
  const time = start === null ? [] : [formatTime(start)];
  if (!repeat) return [relativeDay(date, today), ...time].join(', ');
  const from = daysBetween(today, date) < 7 ? [] : [`from ${relativeDay(date, today)}`];
  return [formatRepeat(repeat), ...time, ...from].join(', ');
}
