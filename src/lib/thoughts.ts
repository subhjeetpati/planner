import { useSyncExternalStore } from 'react';

/** What is typed in Clear your head but not sorted yet. Kept on this device, so closing the app can't lose it. */
const KEY = 'planner-1:thoughts';

function kept(): string {
  try {
    return localStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
}

let text = kept();
const listeners = new Set<() => void>();

export const currentThoughts = () => text;

export function setThoughts(next: string) {
  text = next;
  try {
    if (next) localStorage.setItem(KEY, next);
    else localStorage.removeItem(KEY);
  } catch {
    // Nothing can be kept in this browser. It still works until the page closes.
  }
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const useThoughts = () => useSyncExternalStore(subscribe, () => text);
