import { stylesOf } from '../model/atoms';
import type { App } from '../state/app';

/** What does what, for the list of shortcuts. */
export const MOUSE: readonly (readonly [string, string])[] = [
  ['Turn', 'Drag'],
  ['Move', 'Right-drag or Shift-drag'],
  ['Zoom', 'Scroll or pinch'],
  ['Select an atom', 'Click'],
  ['Select more', 'Shift-click'],
  ['Go to an atom', 'Double-click'],
  ['Menu', 'Right-click'],
];

export const TOUCH: readonly (readonly [string, string])[] = [
  ['Turn', 'One finger'],
  ['Move and zoom', 'Two fingers'],
  ['Select an atom', 'Tap'],
  ['Go to an atom', 'Double tap'],
];

export const KEYS: readonly (readonly [string, string])[] = [
  ['Turn', 'Arrow keys'],
  ['Zoom in or out', '+ or −'],
  ['Look along a, b or c', 'A, B or C'],
  ['Show everything again', 'F'],
  ['Go to the selected atom', 'Z'],
  ['Next kind of drawing', 'S'],
  ['Measure by clicking', 'M'],
  ['Stop, or select nothing', 'Esc'],
  ['Undo', 'Ctrl or ⌘ + Z'],
  ['Redo', 'Shift + Ctrl or ⌘ + Z'],
  ['Type a command', '/'],
  ['Show this list', '?'],
];

export function handleShortcut(
  event: KeyboardEvent,
  app: App,
  actions: { showHelp(): void; focusPrompt(): void },
): void {
  if (event.defaultPrevented || event.altKey || document.querySelector('dialog[open]')) return;
  const at = event.target instanceof HTMLElement ? event.target : document.body;
  const isField = at.matches('input, textarea, select');
  if (event.ctrlKey || event.metaKey) {
    // Text fields have an undo of their own.
    if (isField || event.key.toLowerCase() !== 'z') return;
    event.preventDefault();
    const what = event.shiftKey ? 'redo' : 'undo';
    if (app.history()[what]) void app.run(what);
    return;
  }
  if (event.key === '?' && !isField) {
    event.preventDefault();
    return actions.showHelp();
  }
  // Elsewhere, keys belong to the control that has the focus.
  if (at !== document.body && !at.closest('.viewport-host')) return;
  if (event.key === '/') {
    event.preventDefault();
    return actions.focusPrompt();
  }
  const active = app.active();
  const engine = app.engine();
  if (!active || !engine) return;
  const step = event.repeat ? 0.04 : 0.09;
  const act: (() => unknown) | undefined = {
    ArrowLeft: () => engine.turn(-step, 0),
    ArrowRight: () => engine.turn(step, 0),
    ArrowUp: () => engine.turn(0, -step),
    ArrowDown: () => engine.turn(0, step),
    '+': () => engine.zoom(1 / 1.12),
    '=': () => engine.zoom(1 / 1.12),
    '-': () => engine.zoom(1.12),
    a: () => app.run('look a'),
    b: () => app.run('look b'),
    c: () => app.run('look c'),
    f: () => app.run('fit'),
    z: () => app.run(active.view.selection ? 'fit selected' : 'fit'),
    s: () => {
      const styles = stylesOf(active);
      return app.run(`style ${styles[(styles.indexOf(active.view.style) + 1) % styles.length]}`);
    },
    m: () => app.setMode(app.mode() === 'measure' ? 'select' : 'measure'),
    Escape: () => {
      if (app.menu()) app.setMenu(null);
      else if (app.mode() !== 'select') app.setMode('select');
      else if (active.view.isolated) void app.run('isolate off');
      else if (active.view.selection) void app.run('select none');
    },
  }[event.key.length === 1 ? event.key.toLowerCase() : event.key];
  if (!act) return;
  event.preventDefault();
  act();
}
