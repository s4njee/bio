import { createMemo, createSignal, For, Show } from 'solid-js';
import type { CellParameters, Centring, CrystalSystem } from '../../crystal';
import { findEntry, LIBRARY, loadEntry } from '../../data/library';
import { CENTRINGS, SYSTEMS } from '../../model/describe';
import {
  FREE,
  fingerprint,
  LATTICES,
  type LatticeRecipe,
  latticeCrystal,
  readRecipe,
  TYPICAL,
  writeRecipe,
} from '../../model/lattice';
import { useApp } from '../../state/app';
import { Slider } from '../DrawingOptions';
import { Button, IconButton } from '../primitives/Button';
import { Text } from './Term';

const NAMES: Readonly<Record<keyof CellParameters, string>> = {
  a: 'a',
  b: 'b',
  c: 'c',
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
};

const EXAMPLES = [
  ['Copper', 'cubic F 3.61 / Cu 0 0 0'],
  ['Iron', 'cubic I 2.87 / Fe 0 0 0'],
  ['Salt', 'cubic F 5.64 / Na 0 0 0 / Cl 0.5 0 0'],
  ['Diamond', 'cubic F 3.57 / C 0 0 0 / C 0.25 0.25 0.25'],
  ['Caesium chloride', 'cubic P 4.12 / Cs 0 0 0 / Cl 0.5 0.5 0.5'],
] as const;

/** What a cell with these numbers could also be. The numbers alone allow more symmetry than was asked for. */
function specialCase({ system, cell }: LatticeRecipe): string | null {
  const near = (p: number, q: number) => Math.abs(p - q) < 0.011;
  const { a, b, c, alpha, beta, gamma } = cell;
  const right = [alpha, beta, gamma].every((x) => near(x, 90));
  if (system === 'cubic') return null;
  if (right && near(a, b) && near(b, c))
    return 'All edges are equal and all angles are 90°. This is a cube.';
  if (system === 'trigonal')
    return near(alpha, 60)
      ? 'At exactly 60°, this is the small cell of a face-centred cube.'
      : null;
  if (right && system !== 'tetragonal' && (near(a, b) || near(b, c) || near(a, c)))
    return 'Two edges are equal and all angles are 90°. This is a tetragonal cell.';
  if (right && (system === 'monoclinic' || system === 'triclinic'))
    return 'All angles are 90°. This is an orthorhombic cell.';
  if (system === 'triclinic' && [alpha, beta, gamma].filter((x) => near(x, 90)).length === 2)
    return 'Two angles are 90°. This is a monoclinic cell.';
  return null;
}

/** The structures of the library by how their atoms are arranged, to name what someone has made. */
let known: Promise<ReadonlyMap<string, string>> | null = null;
const knownStructures = () =>
  (known ??= Promise.allSettled(
    LIBRARY.filter(
      ({ shelf, id }) => shelf !== 'everyday' || ['salt', 'diamond', 'copper'].includes(id),
    ).map(async (entry) => [fingerprint(await loadEntry(entry)), entry.id] as const),
  ).then(
    (all) =>
      new Map(all.flatMap((one) => (one.status === 'fulfilled' ? [one.value] : [])).reverse()),
  ));

/** Choose a lattice, put atoms in it, and see what it makes. */
export function Build() {
  const app = useApp();
  const recipe = createMemo((): LatticeRecipe => {
    const source = app.active()?.source;
    return source?.kind === 'lattice'
      ? readRecipe(source.text)
      : { ...readRecipe('cubic P 4'), atoms: [{ element: 'Po', position: [0, 0, 0] }] };
  });
  const isShown = () => app.active()?.source.kind === 'lattice';
  const show = (next: Partial<LatticeRecipe>, merge?: string) =>
    void app.run(`lattice ${writeRecipe({ ...recipe(), ...next })}`, merge ? { merge } : {});
  const choose = (system: CrystalSystem, centring: Centring) =>
    show({ system, centring, cell: TYPICAL[system] });

  const [element, setElement] = createSignal('Na');
  const [place, setPlace] = createSignal('0.5 0.5 0.5');
  const made = createMemo(async () => {
    const source = app.active()?.source;
    if (source?.kind !== 'lattice' || source.text.split('/').length < 2) return null;
    const id = (await knownStructures()).get(fingerprint(latticeCrystal(source.text)));
    return id ? findEntry(id) : null;
  });

  return (
    <div class="card-stack">
      <section>
        <h2>Fourteen lattices</h2>
        <p>
          <Text text="A crystal is a [[lattice]], a grid of points, with the same atoms at each point. There are seven kinds of boxes, the [[crystal-system|crystal systems]], and some also have points inside or on their faces." />
        </p>
        <div class="lattices">
          <For each={Object.keys(LATTICES) as CrystalSystem[]}>
            {(system) => (
              <div>
                <span title={SYSTEMS[system].text}>{SYSTEMS[system].name}</span>
                <For each={LATTICES[system]}>
                  {(centring) => (
                    <button
                      type="button"
                      class="chip"
                      aria-label={`${SYSTEMS[system].name}, ${CENTRINGS[centring].name}`}
                      title={CENTRINGS[centring].text}
                      aria-pressed={
                        isShown() && recipe().system === system && recipe().centring === centring
                          ? 'true'
                          : 'false'
                      }
                      onClick={() => choose(system, centring)}
                    >
                      {centring}
                    </button>
                  )}
                </For>
              </div>
            )}
          </For>
        </div>
      </section>
      <Show when={isShown()}>
        <section>
          <h3>
            {SYSTEMS[recipe().system].name}, {CENTRINGS[recipe().centring].name}
          </h3>
          <p>{SYSTEMS[recipe().system].text}</p>
          <For each={FREE[recipe().system]}>
            {(key) => {
              const isAngle = key.length > 1;
              return (
                <Slider
                  label={NAMES[key]}
                  min={isAngle ? 50 : 2}
                  max={isAngle ? 130 : 10}
                  step={isAngle ? 0.5 : 0.01}
                  value={recipe().cell[key]}
                  text={isAngle ? `${recipe().cell[key]}°` : `${recipe().cell[key].toFixed(2)} Å`}
                  onInput={(value) =>
                    show({ cell: { ...recipe().cell, [key]: value } }, `lattice ${key}`)
                  }
                />
              );
            }}
          </For>
          <Show when={specialCase(recipe())}>{(text) => <p class="result">{text()}</p>}</Show>
        </section>
        <section>
          <h3>Put atoms in it</h3>
          <p>
            <Text text="Each atom is repeated at every [[lattice-point|lattice point]]. Places are in [[fraction|parts of the cell]]." />
          </p>
          <ul class="plain-list">
            <For each={recipe().atoms}>
              {({ element: symbol, position }, i) => (
                <li class="atom-row">
                  <span>
                    {symbol} at {position.map((x) => Math.round(x * 1000) / 1000).join(', ')}
                  </span>
                  <Show when={recipe().atoms.length > 1}>
                    <IconButton
                      icon="close"
                      label={`Remove ${symbol}`}
                      onClick={() => show({ atoms: recipe().atoms.filter((_, k) => k !== i()) })}
                    />
                  </Show>
                </li>
              )}
            </For>
          </ul>
          <form
            class="atom-form"
            onSubmit={(event) => {
              event.preventDefault();
              void app.run(
                `lattice ${writeRecipe(recipe())} / ${element().trim()} ${place().trim()}`,
              );
            }}
          >
            <TextInput label="Element" value={element()} onInput={setElement} />
            <TextInput label="Place in the cell" value={place()} onInput={setPlace} />
            <Button type="submit">Add</Button>
          </form>
          <Show when={made()}>
            {(entry) => (
              <p class="result" role="status">
                Its atoms are arranged like those of <strong>{entry().name.toLowerCase()}</strong>.{' '}
                <button
                  type="button"
                  class="link"
                  onClick={() => void app.run(`beside ${entry().id}`)}
                >
                  Put it beside
                </button>
              </p>
            )}
          </Show>
        </section>
      </Show>
      <section>
        <h3>Start from one that works</h3>
        <ul class="chips">
          <For each={EXAMPLES}>
            {([name, text]) => (
              <li>
                <button type="button" class="chip" onClick={() => void app.run(`lattice ${text}`)}>
                  {name}
                </button>
              </li>
            )}
          </For>
        </ul>
        <p class="faint">
          Polonium stands for a plain point, as it is the only element that is simple cubic.
        </p>
      </section>
    </div>
  );
}

const TextInput = (props: { label: string; value: string; onInput: (value: string) => void }) => (
  <label class="small-field">
    <span>{props.label}</span>
    <input
      type="text"
      autocomplete="off"
      spellcheck="false"
      value={props.value}
      onInput={(event) => props.onInput(event.currentTarget.value)}
    />
  </label>
);
