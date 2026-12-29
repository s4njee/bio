import { createMemo } from 'solid-js';
import { molecule } from '../molecules/molecules';
import { sceneOf } from '../scenes';
import { useApp } from '../state/app';
import { duration, percent, thousands } from '../util/text';
import { countsIn } from './counts';

export function StatusBar() {
  const app = useApp();
  const total = createMemo(() => {
    const stage = app.stage();
    if (!stage) return 0;
    return [...countsIn(stage, app.settings().crowding)].reduce(
      (sum, [id, { number, isPart }]) =>
        app.settings().hidden.includes(id) || isPart ? sum : sum + number,
      0,
    );
  });
  // A place that is seen face on is moved about like a map, not turned.
  const flat = () => {
    const id = app.settings().scene;
    return id !== null && sceneOf(id)?.flat === true;
  };
  const chosen = () => {
    const one = app.chosen();
    return one ? molecule(one.molecule).name : '';
  };
  return (
    <footer class="status-bar">
      <p aria-live="polite">
        {chosen() ||
          `Drag to ${flat() ? 'move about' : 'turn'}, scroll to zoom, click a molecule to learn about it`}
      </p>
      <p class="number">
        {app.stage()
          ? `${thousands(total())} large molecules, ${percent(app.stage()!.usual * app.settings().crowding)} full${app.time() > 0 ? `, ${duration(app.time())} have passed` : ''}`
          : ''}
      </p>
    </footer>
  );
}
