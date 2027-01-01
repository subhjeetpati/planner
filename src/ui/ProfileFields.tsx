import { TRACKER_INFO } from '../lib/entries';
import { change, target, typedName } from '../lib/settings';
import { commit } from '../lib/store';
import { TRACKERS, type Data } from '../lib/types';
import { NumberInput } from './NumberInput';

/** Used in first-time setup and in settings. Both save as you type. */
export function NameField({ data }: { data: Data }) {
  return (
    <label className="field">
      <span>Your name</span>
      <input value={typedName(data)} maxLength={30} autoComplete="given-name" autoCapitalize="words" enterKeyHint="done" onChange={(event) => commit(change('name', event.target.value))} />
    </label>
  );
}

export function TargetFields({ data }: { data: Data }) {
  return (
    <div className="targets">
      {TRACKERS.map((tracker) => {
        const { name, unit, max } = TRACKER_INFO[tracker];
        return (
          <label key={tracker} className="field">
            <span>{name}, {unit}</span>
            <NumberInput value={target(data, tracker)} min={tracker === 'sleep' ? 0.5 : 1} max={max} whole={tracker !== 'sleep'} onChange={(value) => commit(change(`target:${tracker}`, value))} />
          </label>
        );
      })}
    </div>
  );
}
