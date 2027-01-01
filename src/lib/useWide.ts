import { useSyncExternalStore } from 'react';

const query = matchMedia('(min-width: 900px)');
const subscribe = (listener: () => void) => {
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
};

/** True from 900px wide, where the tab bar becomes a rail. */
export const useWide = () => useSyncExternalStore(subscribe, () => query.matches);
