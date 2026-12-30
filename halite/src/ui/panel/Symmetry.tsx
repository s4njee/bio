import { createMemo, For, Show } from 'solid-js';
import {
  drawnElements,
  kindsIn,
  pointGroup,
  symmetryElements,
  type SymmetryKind,
} from '../../crystal';
import type { CrystalObject } from '../../model/types';
import { useApp } from '../../state/app';
import { count } from '../../util/text';
import { Toggle } from '../primitives/Toggle';
import { Term } from './Term';

const NAMES: Readonly<Record<SymmetryKind, string>> = {
  2: 'Half turns',
  3: 'Third turns',
  4: 'Quarter turns',
  6: 'Sixth turns',
  mirrors: 'Mirrors',
  centres: 'Centres',
  screws: 'Turns with a step along the axis',
  glides: 'Mirrors with a step along the plane',
};

/** What can be done to the crystal so that it looks the same after. */
export function Symmetry(props: { object: CrystalObject }) {
  const app = useApp();
  const crystal = () => props.object.crystal;
  const kinds = createMemo(() => kindsIn(symmetryElements(crystal())));
  const shown = () => props.object.view.symmetry;
  const group = createMemo(() => pointGroup(crystal().operations));
  const left = () => {
    const now = crystal();
    return shown().reduce((sum, kind) => {
      const { axes, mirrors, centres, total } = drawnElements(now, kind);
      return sum + total - axes.length - mirrors.length - centres.length;
    }, 0);
  };
  const toggle = (kind: SymmetryKind, on: boolean) => {
    const next = kinds().filter((one) => (one === kind ? on : shown().includes(one)));
    void app.run(`symmetry ${next.join(' ') || 'off'}`);
  };
  return (
    <section>
      <h3>
        <Term id="symmetry">Turn it, and nothing changes</Term>
      </h3>
      <Show
        when={kinds().length > 0}
        fallback={<p>This crystal has no turns and no mirrors. All it does is repeat.</p>}
      >
        <p>
          There are {count(group().order, 'way')} to turn or mirror this crystal so that it looks
          the same as before. Draw what stays in place:
        </p>
        <For each={kinds()}>
          {(kind) => (
            <Toggle
              label={NAMES[kind]}
              on={shown().includes(kind)}
              onChange={(on) => toggle(kind, on)}
            />
          )}
        </For>
        <Show when={left() > 0}>
          <p class="faint">
            Drawn are those nearest to the middle of the cell. There are {left()} more in it, which
            are the same again.
          </p>
        </Show>
        <p class="faint">
          Crystal class {group().symbol}. A dashed quarter turn also turns the crystal inside out.
        </p>
      </Show>
    </section>
  );
}
