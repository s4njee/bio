import type { App } from '../state/app';

/** What does what, for the list of shortcuts. */
export const MOUSE: readonly (readonly [string, string])[] = [
  ['Turn', 'Drag'],
  ['Move', 'Right-drag or Shift-drag'],
  ['Zoom', 'Scroll or pinch'],
  ['See what a part is', 'Click it'],
  ['Go close to a part', 'Double-click it'],
];

export const TOUCH: readonly (readonly [string, string])[] = [
  ['Turn', 'One finger'],
  ['Move and zoom', 'Two fingers'],
  ['See what a part is', 'Tap it'],
];

export const KEYS: readonly (readonly [string, string])[] = [
  ['Peel one layer more or less', '] or ['],
  ['Cut from above, front or side', '1, 2 or 3'],
  ['Move the cut', 'Page Up or Page Down'],
  ['Pull apart, or together', 'P'],
  ['Nerve fibres or blood flow on or off, in a brain', 'N'],
  ['Where fibres cross, one direction or all', 'X'],
  ['Stop the heart, or let it beat', 'Space'],
  ['Show the picked part alone', 'A'],
  ['Hide the picked part', 'H'],
  ['Turn', 'Arrow keys'],
  ['Zoom in or out', '+ or −'],
  ['Back to the first view', 'F'],
  ['Let go of the part, or end the cut', 'Esc'],
  ['Show this list', '?'],
];

export function handleShortcut(event: KeyboardEvent, app: App, showHelp: () => void): void {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
  if (document.querySelector('dialog[open], [popover="auto"]:popover-open')) return;
  const at = event.target instanceof HTMLElement ? event.target : document.body;
  // These use the same keys themselves.
  if (at.matches('input:not([type="checkbox"]), textarea, select, [role="tab"]')) return;
  if (event.key === '?') {
    event.preventDefault();
    return showHelp();
  }
  const { step, cut, apart, family, isAlone, hasFibres, spots, scan, still } = app.now();
  const engine = app.engine();
  const far = event.shiftKey ? 0.35 : 0.09;
  const act = (
    {
      ArrowLeft: engine && (() => engine.turn(-far, 0)),
      ArrowRight: engine && (() => engine.turn(far, 0)),
      ArrowUp: engine && (() => engine.turn(0, -far)),
      ArrowDown: engine && (() => engine.turn(0, far)),
      '+': engine && (() => engine.zoom(1 / 1.12)),
      '=': engine && (() => engine.zoom(1 / 1.12)),
      '-': engine && (() => engine.zoom(1.12)),
      f: engine && (() => (spots ? engine.faceSpots() : cut ? engine.face(cut) : engine.fit())),
      ']': () => app.peel(step + 1),
      '[': () => app.peel(step - 1),
      1: () => app.setCut(cut === 'top' ? null : 'top'),
      2: () => app.setCut(cut === 'front' ? null : 'front'),
      3: () => app.setCut(cut === 'side' ? null : 'side'),
      PageUp: cut && (() => app.moveCut(scan === 'heart' ? 1 : 4)),
      PageDown: cut && (() => app.moveCut(scan === 'heart' ? -1 : -4)),
      ' ':
        scan === 'heart' && !at.matches('button, summary, a')
          ? () => app.beat(still !== null)
          : null,
      p: () => app.pull(apart > 0 ? 0 : 1),
      n: app.subject().fibres ? () => app.showFibres(!hasFibres) : null,
      x: app.subject().spotsAt ? () => app.showSpots(spots === 'one' ? 'all' : 'one') : null,
      a: family && (() => app.change({ isAlone: !isAlone })),
      h: family && (() => app.toggle([family], false)),
      Escape: family
        ? () => app.choose(null)
        : cut
          ? () => app.setCut(null)
          : spots
            ? () => app.showSpots(null)
            : null,
    } as Record<string, (() => void) | null>
  )[event.key.length === 1 ? event.key.toLowerCase() : event.key];
  if (!act) return;
  event.preventDefault();
  act();
}
