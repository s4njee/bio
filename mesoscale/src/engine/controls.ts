export interface ControlActions {
  turn(right: number, down: number, roll?: number): void;
  /** In pixels. */
  move(right: number, down: number): void;
  /** Around a place in window coordinates. */
  zoom(factor: number, x: number, y: number): void;
  start(): void;
  hover(x: number, y: number): void;
  leave(): void;
  click(event: PointerEvent): void;
  doubleClick(event: MouseEvent): void;
  menu(x: number, y: number): void;
}

/** A finger or pointer that moved less than this many pixels meant to click. */
const STILL = 5;
/** How long a finger rests until it asks for the menu, in milliseconds. */
const LONG = 550;

/**
 * One finger or the left button turns; two fingers, the right button or Shift move; the wheel and
 * a pinch zoom, and two fingers that turn about each other roll. Where the scene is seen face on,
 * `isFlat` says so, and every drag moves about instead.
 */
export function listen(
  element: HTMLElement,
  actions: ControlActions,
  isFlat: () => boolean = () => false,
): () => void {
  const pointers = new Map<number, { x: number; y: number }>();
  let travelled = 0;
  let moving = false;
  let long: ReturnType<typeof setTimeout> | undefined;
  const listening = new AbortController();
  const options = { signal: listening.signal };

  const pair = () => {
    const [p, q] = [...pointers.values()];
    if (!p || !q) return null;
    return {
      x: (p.x + q.x) / 2,
      y: (p.y + q.y) / 2,
      apart: Math.hypot(p.x - q.x, p.y - q.y),
      angle: Math.atan2(q.y - p.y, q.x - p.x),
    };
  };

  element.addEventListener(
    'pointerdown',
    (event) => {
      if (event.button === 1) event.preventDefault();
      // The scene may have been given up in the meantime; a pointer that is gone can't be held.
      try {
        element.setPointerCapture(event.pointerId);
      } catch {
        return;
      }
      if (pointers.size === 0) travelled = 0;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      moving = event.button === 2 || event.button === 1 || event.shiftKey;
      actions.start();
      clearTimeout(long);
      if (event.pointerType === 'touch' && pointers.size === 1) {
        long = setTimeout(() => {
          if (travelled < STILL && pointers.size === 1) {
            travelled = Infinity;
            actions.menu(event.clientX, event.clientY);
          }
        }, LONG);
      }
    },
    options,
  );
  element.addEventListener(
    'pointermove',
    (event) => {
      const last = pointers.get(event.pointerId);
      if (!last) {
        if (event.pointerType !== 'touch') actions.hover(event.clientX, event.clientY);
        return;
      }
      const [dx, dy] = [event.clientX - last.x, event.clientY - last.y];
      travelled += Math.hypot(dx, dy);
      const before = pair();
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (travelled < STILL) return;
      clearTimeout(long);
      const now = pair();
      if (before && now) {
        actions.move(now.x - before.x, now.y - before.y);
        if (before.apart > 10) actions.zoom(before.apart / now.apart, now.x, now.y);
        if (!isFlat()) {
          let roll = now.angle - before.angle;
          if (roll > Math.PI) roll -= 2 * Math.PI;
          if (roll < -Math.PI) roll += 2 * Math.PI;
          actions.turn(0, 0, -roll);
        }
      } else if (moving || isFlat()) actions.move(dx, dy);
      else actions.turn(dx * 0.0085, dy * 0.0085);
    },
    options,
  );
  const lift = (event: PointerEvent) => {
    clearTimeout(long);
    if (!pointers.delete(event.pointerId)) return;
    const still = travelled < STILL && pointers.size === 0;
    if (!still || event.type !== 'pointerup') return;
    if (event.button === 2) actions.menu(event.clientX, event.clientY);
    else if (event.button === 0) actions.click(event);
  };
  element.addEventListener('pointerup', lift, options);
  element.addEventListener('pointercancel', lift, options);
  element.addEventListener('pointerleave', () => actions.leave(), options);
  element.addEventListener('dblclick', (event) => actions.doubleClick(event), options);
  element.addEventListener('contextmenu', (event) => event.preventDefault(), options);
  element.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      const lines = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1;
      // A pinch on a trackpad comes as a wheel with Ctrl held, and moves less.
      const speed = event.ctrlKey ? 0.01 : 0.0016;
      const by = Math.max(-240, Math.min(240, event.deltaY * lines));
      actions.zoom(Math.exp(by * speed), event.clientX, event.clientY);
    },
    { ...options, passive: false },
  );
  return () => {
    clearTimeout(long);
    listening.abort();
  };
}
