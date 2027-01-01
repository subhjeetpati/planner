import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

/** How long a finger rests before it lifts something. Any sooner and it is a scroll or a tap. */
export const HOLD = 300;
/** A resting finger can tremble this far, and a mouse has to travel a little before it drags. */
const FINGER_SLIP = 8;
const MOUSE_SLIP = 4;
/** After a fling, a finger that lands is stopping the scroll, not picking something up. */
const SETTLE = 150;

export interface Point {
  x: number;
  y: number;
}

interface Handlers {
  /** Returns false when this can't be picked up. */
  lift: (source: HTMLElement, from: Point) => boolean;
  /** Called on every frame while something is held. */
  move: (at: Point) => void;
  drop: () => void;
  cancel: () => void;
  /** A slow press that never moved. It opens the thing, as a quick tap does. */
  tap: (source: HTMLElement) => void;
}

const far = (a: Point, b: Point, slip: number) => Math.hypot(a.x - b.x, a.y - b.y) > slip;

/**
 * Picks up anything inside `root` marked `data-grab`: with a mouse by pulling it, with a finger by
 * holding it first, so that swiping over it only scrolls.
 */
export function useDragging(root: RefObject<HTMLElement | null>, handlers: Handlers) {
  const latest = useRef(handlers);
  useLayoutEffect(() => {
    latest.current = handlers;
  });

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const stop = new AbortController();
    const on = latest;

    let source: HTMLElement | null = null;
    let from: Point = { x: 0, y: 0 };
    let at = from;
    let held = false;
    let moved = false;
    let timer = 0;
    let frame = 0;
    let scrolledAt = -SETTLE;
    let swallowClick = false;

    const clear = () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      source = null;
      held = false;
      moved = false;
    };
    const everyFrame = () => {
      if (moved) on.current.move(at);
      frame = requestAnimationFrame(everyFrame);
    };
    const pickUp = () => {
      if (!source) return;
      held = on.current.lift(source, from);
      if (held) everyFrame();
      else clear();
    };
    const cancel = () => {
      if (held) on.current.cancel();
      clear();
    };
    const letGo = () => {
      const pressed = source!;
      const dragged = moved;
      if (dragged) on.current.move(at);
      clear();
      if (dragged) on.current.drop();
      else {
        on.current.cancel();
        on.current.tap(pressed);
      }
    };
    const grabbed = (event: Event) => (event.target as Element).closest<HTMLElement>('[data-grab]');
    const listen = <K extends keyof HTMLElementEventMap>(target: HTMLElement | Window, type: K, listener: (event: HTMLElementEventMap[K]) => void, options?: AddEventListenerOptions) =>
      target.addEventListener(type, listener as EventListener, { ...options, signal: stop.signal });

    // Fingers
    listen(element, 'touchstart', (event) => {
      if (source) return cancel(); // A second finger means something else.
      if (event.touches.length > 1 || performance.now() - scrolledAt < SETTLE) return;
      source = grabbed(event);
      if (!source) return;
      from = at = { x: event.touches[0]!.clientX, y: event.touches[0]!.clientY };
      timer = window.setTimeout(pickUp, HOLD);
    }, { passive: true });
    // Has to be in place before the finger lands, and not passive, or the page scrolls under the drag.
    listen(element, 'touchmove', (event) => {
      if (!source) return;
      at = { x: event.touches[0]!.clientX, y: event.touches[0]!.clientY };
      if (!held) {
        if (far(at, from, FINGER_SLIP)) clear();
        return;
      }
      if (event.cancelable) event.preventDefault();
      moved ||= far(at, from, FINGER_SLIP);
    }, { passive: false });
    listen(element, 'touchend', (event) => {
      if (!held) return clear();
      event.preventDefault(); // Otherwise a click follows.
      letGo();
    }, { passive: false });
    listen(element, 'touchcancel', cancel);
    listen(element, 'contextmenu', (event) => source && event.preventDefault());
    listen(element, 'scroll', () => {
      scrolledAt = performance.now();
      if (!held) clear();
    }, { capture: true, passive: true });

    // Mouse
    listen(element, 'pointerdown', (event) => {
      swallowClick = false;
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      source = grabbed(event);
      from = at = { x: event.clientX, y: event.clientY };
    });
    listen(window, 'pointermove', (event) => {
      if (!source || event.pointerType !== 'mouse') return;
      if (!(event.buttons & 1)) return cancel(); // Let go outside the window.
      at = { x: event.clientX, y: event.clientY };
      if (!held && far(at, from, MOUSE_SLIP)) {
        moved = true;
        pickUp();
      }
    });
    listen(window, 'pointerup', (event) => {
      if (event.pointerType !== 'mouse') return;
      if (!held) return clear();
      swallowClick = true;
      letGo();
    });
    listen(element, 'click', (event) => {
      if (!swallowClick) return;
      swallowClick = false;
      event.preventDefault();
      event.stopPropagation();
    }, { capture: true });

    listen(window, 'keydown', (event) => {
      if (event.key !== 'Escape' || !held) return;
      event.preventDefault();
      swallowClick = true;
      cancel();
    });
    listen(window, 'blur', cancel);

    return () => {
      cancel();
      stop.abort();
    };
  }, [root]);
}
