import { useEffect, useRef, type MouseEvent } from 'react';

/** A panel from the bottom of a phone, or the middle of a laptop. Closing it puts focus back where it was. */
export function useSheet(onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const close = () => ref.current?.close();
  return {
    close,
    sheet: { ref, className: 'sheet', onClose, onClick: (event: MouseEvent) => event.target === ref.current && close() },
  };
}
