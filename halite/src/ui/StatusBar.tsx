import { createMemo } from 'solid-js';
import { neighboursOf, type Place, placeIn, placesOf } from '../model/atoms';
import { elementName } from '../model/describe';
import { select, SelectionError } from '../model/selection';
import type { CrystalObject } from '../model/types';
import { useApp } from '../state/app';
import { capital, count } from '../util/text';

/** “Sodium Na1, 6 neighbours” */
export function describePlace(object: CrystalObject, { atom }: Place): string {
  const { site } = atom;
  return `${capital(elementName(site.element))} ${site.label}, ${count(neighboursOf(object, atom).length, 'neighbour')}`;
}

export function StatusBar(props: { log: boolean; onLog: () => void }) {
  const app = useApp();
  const selected = createMemo(() => {
    const object = app.active();
    if (!object?.view.selection) return '';
    try {
      const keys = select(object.view.selection, object, placesOf(object), app.model().names);
      const [only] = keys;
      const place = keys.size === 1 && only ? placeIn(object, only) : null;
      return place
        ? `Selected: ${describePlace(object, place)}`
        : `Selected: ${count(keys.size, 'atom')}`;
    } catch (error) {
      if (error instanceof SelectionError) return '';
      throw error;
    }
  });
  return (
    <footer class="status-bar">
      <p aria-live="polite">
        {selected() || 'Drag to turn, scroll to zoom, click an atom to learn about it'}
      </p>
      <button
        type="button"
        class="link"
        aria-expanded={props.log ? 'true' : 'false'}
        onClick={() => props.onLog()}
      >
        {props.log ? 'Hide what I did' : 'Show what I did'}
      </button>
    </footer>
  );
}
