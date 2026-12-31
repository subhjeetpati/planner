import { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

/** Saves the app on the device so it opens with no signal, and looks for a new version each time it is opened. */
export function startOffline() {
  registerSW({
    immediate: true,
    onRegisteredSW(_url, registration) {
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && navigator.onLine) registration?.update().catch(() => {});
      });
    },
  });
  // Ask the browser not to clear what is saved here when space runs low.
  navigator.storage?.persist?.().catch(() => {});
}

/** True once everything needed to open offline is saved. */
export function useOfflineReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    navigator.serviceWorker?.ready.then(() => live && setReady(true));
    return () => {
      live = false;
    };
  }, []);
  return ready;
}

/** True when opened from the home screen or dock, with no browser bar. */
export function openedAsApp(): boolean {
  const ios = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return ios || matchMedia('(display-mode: standalone)').matches;
}
