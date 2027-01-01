import { AREAS, type Area, type Data, type Rows, type Setting, type Tracker } from './types';

const DEFAULT_AREA_NAMES: Record<Area, string> = { body: 'Body', mind: 'Mind', work: 'Work', life: 'Life' };
const DEFAULT_TARGETS: Record<Tracker, number> = { water: 8, sleep: 7.5, move: 30, read: 20 };

type SettingId = 'name' | 'setup' | `target:${Tracker}` | `area:${Area}`;

const read = (data: Data, id: SettingId): Setting['value'] | undefined => {
  const row = data.settings.get(id);
  return row && !row.deleted ? row.value : undefined;
};

export const change = (id: SettingId, value: Setting['value']): Rows => ({ settings: [{ id, value }] });

export const typedName = (data: Data) => String(read(data, 'name') ?? '');
export const userName = (data: Data) => typedName(data).trim();

export function target(data: Data, tracker: Tracker): number {
  const value = read(data, `target:${tracker}`);
  return typeof value === 'number' && value > 0 ? value : DEFAULT_TARGETS[tracker];
}

/** What is typed in settings, or the usual name while the box is empty. */
export const areaNames = (data: Data) =>
  Object.fromEntries(AREAS.map((area) => [area, String(read(data, `area:${area}`) ?? '').trim() || DEFAULT_AREA_NAMES[area]])) as Record<Area, string>;
export const typedAreaName = (data: Data, area: Area) => String(read(data, `area:${area}`) ?? DEFAULT_AREA_NAMES[area]);

export const isSetUp = (data: Data) => read(data, 'setup') === true;
export const finishSetup = () => change('setup', true);
