import { createMemo, createSignal, For, Show } from 'solid-js';
import {
  family,
  formatIndices,
  type Indices,
  intercepts,
  isNonmetal,
  levelsOf,
  spacing,
  splitsOf,
} from '../../crystal';
import { neighbourhoodOf } from '../../model/atoms';
import type { CrystalObject } from '../../model/types';
import { useApp } from '../../state/app';
import { count } from '../../util/text';
import { Button } from '../primitives/Button';
import { Toggle } from '../primitives/Toggle';
import { Term, Text } from './Term';

/** Three small whole numbers with buttons to change them. */
export function Triple(props: {
  names: readonly string[];
  value: Indices;
  onChange: (value: Indices) => void;
}) {
  const set = (at: number, n: number) => {
    if (!Number.isInteger(n) || Math.abs(n) > 20) return;
    props.onChange(props.value.map((one, i) => (i === at ? n : one)) as unknown as Indices);
  };
  return (
    <div class="triple">
      <For each={props.names}>
        {(name, i) => (
          <label>
            <span>{name}</span>
            <input
              type="number"
              step={1}
              min={-20}
              max={20}
              value={props.value[i()]}
              onChange={(event) => set(i(), event.currentTarget.valueAsNumber)}
            />
          </label>
        )}
      </For>
    </div>
  );
}

const part = (x: number) => {
  const n = [1, 2, 3, 4, 5, 6].find((d) => Math.abs(x * d - Math.round(x * d)) < 1e-6);
  if (!n) return x.toFixed(2);
  const top = Math.round(x * n);
  return n === 1 ? String(top) : `${top}/${n}`;
};

export function Planes(props: { object: CrystalObject }) {
  const app = useApp();
  const crystal = () => props.object.crystal;
  const [hkl, setHkl] = createSignal<Indices>([1, 1, 1]);
  const [all, setAll] = createSignal(true);
  const [uvw, setUvw] = createSignal<Indices>([1, 1, 0]);
  const four = () => crystal().system === 'hexagonal' || crystal().system === 'trigonal';
  const isZero = (v: Indices) => v.every((n) => n === 0);
  const cuts = () => intercepts(hkl());
  const equal = createMemo(() => (isZero(hkl()) ? [] : family(hkl(), crystal().operations)));
  const show = (next: Indices) => {
    setHkl(next);
    void app.run(`plane ${next.join(' ')}${all() ? ' family' : ''}`);
  };
  const isOn = () => props.object.view.planes.length > 0;
  return (
    <div class="card-stack">
      <section>
        <h2>Cuts through the crystal</h2>
        <p>
          <Text text="A [[plane]] has three numbers as its name, its [[miller|Miller indices]]. Crystals split, grow and scatter X-rays along such planes." />
        </p>
        <ul class="chips">
          <For
            each={
              [
                [1, 0, 0],
                [1, 1, 0],
                [1, 1, 1],
                [2, 0, 0],
                [2, 1, 1],
              ] as const
            }
          >
            {(one) => (
              <li>
                <button type="button" class="chip" onClick={() => show(one)}>
                  {formatIndices(one, '()', four())}
                </button>
              </li>
            )}
          </For>
        </ul>
        <Triple names={['h', 'k', 'l']} value={hkl()} onChange={setHkl} />
        <Toggle label="All parallel planes" on={all()} onChange={setAll} />
        <div class="button-row">
          <Button primary disabled={isZero(hkl())} onClick={() => show(hkl())}>
            Show it
          </Button>
          <Button
            disabled={isZero(hkl())}
            onClick={() => void app.run(`look (${hkl().join(' ')})`)}
          >
            Look at it
          </Button>
          <Show when={isOn()}>
            <Button onClick={() => void app.run('plane off')}>Remove</Button>
          </Show>
        </div>
      </section>
      <Show when={!isZero(hkl())}>
        <section>
          <h3>Where {formatIndices(hkl(), '()', four())} comes from</h3>
          <ol class="steps">
            <li>
              The first plane after the origin cuts{' '}
              {cuts()
                .map((x, i) => `${'abc'.charAt(i)} ${x === null ? 'nowhere' : `at ${part(x)}`}`)
                .join(', ')}
              .
            </li>
            <li>
              Turn these parts of the cell upside down:{' '}
              {cuts()
                .map((x) => (x === null ? '0' : part(1 / x)))
                .join(', ')}
              . “Nowhere” becomes 0.
            </li>
            <li>These are the numbers: {formatIndices(hkl(), '()', four())}.</li>
          </ol>
          <Show when={four()}>
            <p>
              In a hexagonal crystal a fourth number is often written, the third being −(h + k). It
              makes planes that are equal look alike.
            </p>
          </Show>
          <dl class="facts">
            <div>
              <dt>
                <Term id="spacing">From one to the next</Term>
              </dt>
              <dd>{spacing(crystal().cell, hkl()).toFixed(3)} Å</dd>
            </div>
            <div>
              <dt>Equal by symmetry</dt>
              <dd>{count(equal().length, 'side')}</dd>
            </div>
            <div>
              <dt>Atoms on the fullest one</dt>
              <dd>{levelsOf(crystal(), hkl())[0]!.density.toFixed(1)} in 1 nm²</dd>
            </div>
          </dl>
          <details>
            <summary>The whole family {formatIndices(hkl(), '{}')}</summary>
            <ul class="chips">
              <For each={equal().slice(0, 48)}>
                {(one) => (
                  <li>
                    <button type="button" class="chip" onClick={() => show(one)}>
                      {formatIndices(one, '()', four())}
                    </button>
                  </li>
                )}
              </For>
            </ul>
          </details>
        </section>
      </Show>
      <section>
        <h3>Only the atoms on it</h3>
        <p>
          Cut a thin slice and look at it straight on. The pattern is different on every kind of
          plane.
        </p>
        <div class="button-row">
          <Button
            disabled={isZero(hkl())}
            onClick={() =>
              void app.run(
                `repeat 3 3 3; style space-filling; slice ${hkl().join(' ')} ${Math.round(1.5 * hkl().reduce((sum, n) => sum + n, 0))}`,
              )
            }
          >
            Slice along {formatIndices(hkl(), '()', four())}
          </Button>
          <Show when={props.object.view.cut}>
            <Button onClick={() => void app.run('slice off')}>All atoms again</Button>
          </Show>
        </div>
      </section>
      <Splits object={props.object} onShow={show} four={four()} />
      <section>
        <h3>From three atoms</h3>
        <p>Click three atoms to find the plane that goes through them.</p>
        <Button onClick={() => app.setMode(app.mode() === 'plane' ? 'select' : 'plane')}>
          {app.mode() === 'plane' ? 'Stop' : 'Pick three atoms'}
        </Button>
      </section>
      <section>
        <h3>Directions</h3>
        <p>
          <Text text="A [[direction]] is written in square brackets: so many cells along a, b and c." />
        </p>
        <Triple names={['u', 'v', 'w']} value={uvw()} onChange={setUvw} />
        <div class="button-row">
          <Button
            disabled={isZero(uvw())}
            onClick={() => void app.run(`direction ${uvw().join(' ')}`)}
          >
            Draw the arrow
          </Button>
          <Button
            disabled={isZero(uvw())}
            onClick={() => void app.run(`look [${uvw().join(' ')}]`)}
          >
            Look along it
          </Button>
          <Show when={props.object.view.directions.length > 0}>
            <Button onClick={() => void app.run('direction off')}>Remove</Button>
          </Show>
        </div>
      </section>
    </div>
  );
}

/** Where a crystal splits, or slips if it is a metal. */
function Splits(props: { object: CrystalObject; onShow: (hkl: Indices) => void; four: boolean }) {
  const crystal = () => props.object.crystal;
  const isMetal = () =>
    crystal().sites.every(({ element, charge }) => !charge && !isNonmetal(element));
  const all = createMemo(() =>
    splitsOf(crystal(), neighbourhoodOf(crystal(), props.object.view.limits)),
  );
  const rows = () =>
    (isMetal() ? [...all()].sort((p, q) => q.density - p.density) : all()).slice(0, 5);
  // Molecules are held by forces that aren't bonds, and all cuts between them look free.
  const isLoose = () => all().filter(({ strength }) => strength < 1e-6).length > 2;
  const least = () => rows().find(({ strength }) => strength > 1e-6)?.strength ?? 1;
  return (
    <section>
      <h3>{isMetal() ? 'Where it slips' : 'Where it splits'}</h3>
      <Show
        when={!isLoose()}
        fallback={
          <p>
            This crystal is made of molecules. It can split between them without breaking a bond, so
            counting bonds doesn’t say where.
          </p>
        }
      >
        <p>
          {isMetal()
            ? 'Metals bend because sheets of atoms slide over each other. The fullest sheets are the smoothest, and slide most easily.'
            : 'A hit crystal likes to split where the bonds that have to break are few and weak.'}
        </p>
        <div class="table-scroll">
          <table class="table">
            <thead>
              <tr>
                <th scope="col">Plane</th>
                <Show when={!isMetal()}>
                  <th scope="col" class="number">
                    Bonds to break
                  </th>
                </Show>
                <th scope="col" class="number">
                  Atoms in 1 nm²
                </th>
              </tr>
            </thead>
            <tbody>
              <For each={rows()} keyed={({ hkl }) => hkl.join()}>
                {(row) => (
                  <tr>
                    <th scope="row">
                      <button type="button" class="link" onClick={() => props.onShow(row().hkl)}>
                        {formatIndices(row().hkl, '()', props.four)}
                      </button>
                    </th>
                    <Show when={!isMetal()}>
                      <td class="number">
                        {row().strength < 1e-6
                          ? 'none'
                          : `${(row().strength / least()).toFixed(1)} ×`}
                      </td>
                    </Show>
                    <td class="number">{row().density.toFixed(1)}</td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </div>
        <details>
          <summary>How good is this rule?</summary>
          <p>
            {isMetal()
              ? 'Good for copper, gold and other close-packed metals. Iron has no close-packed sheets, and slips on several kinds of planes in the same directions.'
              : 'It finds the right plane for salt, diamond, fluorite, chalk and graphite. It fails for zinc blende, which splits along (1 1 0): along (1 1 1), one side would be all zinc and the other all sulfur, with opposite charges.'}
          </p>
        </details>
      </Show>
    </section>
  );
}
