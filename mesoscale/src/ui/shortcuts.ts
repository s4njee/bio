import { SCENES } from '../scenes';
import type { App } from '../state/app';
import { STYLES } from '../state/record';

/** What does what, for the list of shortcuts. */
export const MOUSE: readonly (readonly [string, string])[] = [
  ['Turn', 'Drag'],
  ['Move', 'Right-drag or Shift-drag'],
  ['Zoom', 'Scroll or pinch'],
  ['What is this?', 'Click'],
  ['Go to a molecule', 'Double-click'],
];

export const TOUCH: readonly (readonly [string, string])[] = [
  ['Turn', 'One finger'],
  ['Move and zoom', 'Two fingers'],
  ['What is this?', 'Tap'],
  ['Go to a molecule', 'Double tap'],
];

export const KEYS: readonly (readonly [string, string])[] = [
  ['Let time run, or stop it', 'Space'],
  ['Turn', 'Arrow keys'],
  ['Zoom in or out', '+ or −'],
  ['Back to the first view', 'F'],
  ['Next style', 'S'],
  ['Names in a reaction, on or off', 'N'],
  ['Fewer or more molecules', '[ or ]'],
  ['Go to a place', '1 to 6'],
  ['One step back, up to the first page', 'Esc'],
  ['Undo', 'Ctrl or ⌘ + Z'],
  ['Redo', 'Shift + Ctrl or ⌘ + Z'],
  ['Show this list', '?'],
];

/** The page that all of these belong to, if this one is a part of it. */
const PORTFOLIO = '/?viz=mesoscale';

/** One thing at a time gets closed: the choice, what is picked out, the place, and then the app. */
export function stepBack(app: App): void {
  if (app.chosen()) app.choose(null);
  else if (app.now().focus) app.change({ focus: null }, 'show all kinds');
  else if (app.now().scene) app.close();
  else if (window.location.pathname.startsWith('/mesoscale')) window.location.href = PORTFOLIO;
}

export function handleShortcut(event: KeyboardEvent, app: App, showHelp: () => void): void {
  if (event.defaultPrevented || event.altKey) return;
  if (document.querySelector('dialog[open], [popover="auto"]:popover-open')) return;
  const at = event.target instanceof HTMLElement ? event.target : document.body;
  const isField = at.matches('input:not([type="range"], [type="checkbox"]), textarea, select');
  if (event.ctrlKey || event.metaKey) {
    if (isField || event.key.toLowerCase() !== 'z') return;
    event.preventDefault();
    return event.shiftKey ? app.redo() : app.undo();
  }
  if (isField) return;
  if (event.key === '?') {
    event.preventDefault();
    return showHelp();
  }
  if (event.key === 'Escape') {
    event.preventDefault();
    return stepBack(app);
  }
  const place = SCENES[Number(event.key) - 1];
  if (/^[1-9]$/.test(event.key) && place) {
    event.preventDefault();
    return app.open(place.id);
  }
  // Elsewhere, the other keys belong to the control that has the focus.
  if (at !== document.body && !at.closest('.viewport-host')) return;
  const engine = app.engine();
  if (!engine || !app.now().scene) return;
  const step = event.repeat ? 0.04 : 0.09;
  const crowd = (by: number) =>
    app.change(
      { crowding: Math.min(1.4, Math.max(0, Math.round(20 * (app.now().crowding + by)) / 20)) },
      'crowding',
      'crowding',
    );
  const act: (() => void) | undefined = {
    ArrowLeft: () => engine.turn(-step, 0),
    ArrowRight: () => engine.turn(step, 0),
    ArrowUp: () => engine.turn(0, -step),
    ArrowDown: () => engine.turn(0, step),
    '+': () => engine.zoom(1 / 1.12),
    '=': () => engine.zoom(1 / 1.12),
    '-': () => engine.zoom(1.12),
    ' ': () => app.run(!app.isRunning()),
    f: () => app.resetView(),
    n: () => app.setTagged(!app.tagged()),
    '[': () => crowd(-0.1),
    ']': () => crowd(0.1),
    s: () => {
      const i = STYLES.findIndex(({ value }) => value === app.now().style);
      app.change({ style: STYLES[(i + 1) % STYLES.length]!.value }, 'style', 'style');
    },
  }[event.key.length === 1 ? event.key.toLowerCase() : event.key];
  if (!act) return;
  event.preventDefault();
  act();
}
