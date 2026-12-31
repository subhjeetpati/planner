import { useSyncExternalStore } from 'react';

export interface Toast {
  id: number;
  message: string;
  undo?: () => void;
}

const SHOWN_FOR = 8000;
let toast: Toast | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function set(next: Toast | null) {
  toast = next;
  clearTimeout(timer);
  if (next) timer = setTimeout(() => set(null), SHOWN_FOR);
  for (const listener of listeners) listener();
}

export const showToast = (message: string, undo?: () => void) => set({ id: (toast?.id ?? 0) + 1, message, undo });
export const hideToast = () => set(null);

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const useToast = () => useSyncExternalStore(subscribe, () => toast);
