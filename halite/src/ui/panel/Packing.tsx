import { createMemo, createSignal, For, Show } from 'solid-js';
import {
  faultIn,
  holesOf,
  type Indices,
  mainPacking,
  packingEfficiency,
  recognizeStack,
  repeats,
  type Filling,
  slipped,
  stackMistake,
} from '../../crystal';
import { neighbourhoodOf, radiusOf } from '../../model/atoms';
import { elementName } from '../../model/describe';
import { FILLING_NAMES, FILLINGS } from '../../model/stacks';
import type { CrystalObject } from '../../model/types';
import { useApp } from '../../state/app';
import { capital, count } from '../../util/text';
import { Choice, Slider } from '../DrawingOptions';
import { Button } from '../primitives/Button';
import { LAYER_COLORS, toHex } from '../theme/element-colors';
import { Term, Text } from './Term';

const KINDS = { cubic: 'ccp', hexagonal: 'hcp', mixed: 'close-packing' } as const;
const KIND_NAMES = {
  cubic: 'cubic close packing',
  hexagonal: 'hexagonal close packing',
  mixed: 'a mix of both kinds of close packing',
} as const;

export function Packing(props: { object: CrystalObject }) {
  return (
    <div class="card-stack">
      <Show when={props.object.source.kind !== 'stack'}>
        <Found object={props.object} />
      </Show>
      <Stacker object={props.object} />
      <Fill object={props.object} />
      <Ratio />
    </div>
  );
}

/** A direction that lies in the layers, to see them from the side. */
const sideways = ([h, k]: Indices): Indices => (h || k ? [k, -h || 0, 0] : [1, 0, 0]);

/** The packing in the structure on the screen. */
function Found(props: { object: CrystalObject }) {
  const app = useApp();
  const crystal = () => props.object.crystal;
  const packing = createMemo(() => mainPacking(crystal()));
  const holes = createMemo(() => {
    const found = packing();
    if (!found) return null;
    const all = holesOf(crystal(), found.element);
    const of = (kind: 'octahedral' | 'tetrahedral') => {
      const some = all.filter((hole) => hole.kind === kind);
      return { n: some.length, filled: some.filter(({ filledBy }) => filledBy).length };
    };
    const balls = crystal().atoms.filter(({ site }) => site.element === found.element).length;
    return { balls, octahedral: of('octahedral'), tetrahedral: of('tetrahedral') };
  });
  const isMarked = (kind: 'octahedral' | 'tetrahedral') => props.object.view.holes.includes(kind);
  return (
    <section>
      <h2>Layers in {crystal().name.toLowerCase()}</h2>
      <Show
        when={packing()}
        fallback={
          <p>
            No atoms in this crystal lie in <Term id="close-packing">close-packed</Term> layers.
            Below you can stack some yourself.
          </p>
        }
      >
        {(found) => (
          <>
            <p>
              The {elementName(found().element)} atoms are packed in flat layers, in the order{' '}
              {found().sequence}
              {found().sequence.length < 6 ? `${found().sequence}…` : '…'} That is{' '}
              <Term id={KINDS[found().kind]}>{KIND_NAMES[found().kind]}</Term>.
            </p>
            <div class="button-row">
              <Button
                onClick={() =>
                  void app.run(
                    props.object.view.scheme === 'layer'
                      ? 'layers off'
                      : `layers on; look ${sideways(found().hkl).join(' ')}`,
                  )
                }
              >
                {props.object.view.scheme === 'layer' ? 'Usual colours' : 'Colour the layers'}
              </Button>
              <Button onClick={() => void app.run(`look (${found().hkl.join(' ')})`)}>
                Look down on them
              </Button>
            </div>
          </>
        )}
      </Show>
      <Show when={holes()}>
        {(found) => (
          <>
            <h3>The gaps between them</h3>
            <table class="table">
              <thead>
                <tr>
                  <th scope="col">In one cell</th>
                  <th scope="col" class="number">
                    There are
                  </th>
                  <th scope="col" class="number">
                    Filled
                  </th>
                  <th scope="col">Mark</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Balls</th>
                  <td class="number">{found().balls}</td>
                  <td />
                  <td />
                </tr>
                <For each={['octahedral', 'tetrahedral'] as const}>
                  {(kind) => (
                    <tr>
                      <th scope="row">
                        <Term id={`${kind}-hole`}>{capital(kind)} holes</Term>
                      </th>
                      <td class="number">{found()[kind].n}</td>
                      <td class="number">{found()[kind].filled}</td>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`Mark the ${kind} holes`}
                          checked={isMarked(kind)}
                          onChange={(event) => {
                            const on = event.currentTarget.checked;
                            const other = kind === 'octahedral' ? 'tetrahedral' : 'octahedral';
                            void app.run(
                              `holes ${on ? (isMarked(other) ? 'both' : kind) : isMarked(other) ? other : 'off'}`,
                            );
                          }}
                        />
                      </td>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>
            <p>For each ball there is always one large gap, and there are two small ones.</p>
          </>
        )}
      </Show>
    </section>
  );
}

const FAULTS = {
  'left-out':
    'This is ABC with one layer left out, a stacking fault. The balls still touch as many others, so it costs little energy. Bent copper and brass are full of them.',
  turned:
    'The order runs forwards, then backwards: ABC, then CBA. The two halves are mirror images, and are called twins. The layer between them belongs to both.',
  other: 'Most layers follow one order, and a few don’t. That is a stacking fault.',
} as const;

const LETTERS = ['A', 'B', 'C'] as const;

/** Lay down one layer after the other. */
function Stacker(props: { object: CrystalObject }) {
  const app = useApp();
  const stack = () => (props.object.source.kind === 'stack' ? props.object.source.stack : null);
  const layers = () => stack()?.layers ?? '';
  const filling = () => stack()?.filling ?? 'none';
  const lay = (next: string, fill: Filling = filling()) =>
    void app.run(`stack ${next}${fill === 'none' ? '' : ` ${fill}`}`);
  const known = createMemo(() => {
    const now = stack();
    return now && now.layers.length > 1 ? recognizeStack(now) : null;
  });
  const fault = createMemo(() => faultIn(layers()));
  const slip = createMemo(() => slipped(layers()));
  const hint = () => {
    const n = layers().length;
    if (n === 0) return 'Begin with one layer of balls, packed as closely as possible.';
    if (n === 1)
      return 'The next layer lies in the dips of this one. B and C are the two sets of dips.';
    if (n === 2)
      return 'Now it matters. Put the third layer over the first again, or over the dips that are still free.';
    if (!repeats(layers()))
      return 'The top layer is over the bottom one. To go on forever, a stack has to end on another letter.';
    if (fault()) return FAULTS[fault()!.kind];
    return known()
      ? ''
      : 'This order has no name of its own. Some metals and minerals do have long mixed stackings.';
  };
  return (
    <section>
      <h2>Stack the layers yourself</h2>
      <p>{hint()}</p>
      <Show when={fault()}>
        <p class="faint">
          <Text text="Read more about [[stacking-fault|stacking faults]]." />
        </p>
      </Show>
      <Show when={layers()}>
        <ol class="stack" aria-label={`Layers from the bottom: ${layers()}`}>
          <For each={[...layers()].reverse()}>
            {(letter, i) => (
              <li
                class={{ fault: fault()?.at.includes(layers().length - 1 - i()) }}
                style={{
                  '--color': toHex(LAYER_COLORS[letter as 'A']),
                  '--shift': LETTERS.indexOf(letter as 'A'),
                }}
              >
                {letter}
                <Show when={fault()?.at.includes(layers().length - 1 - i())}>
                  <span>out of order</span>
                </Show>
              </li>
            )}
          </For>
        </ol>
      </Show>
      <div class="button-row">
        <Show
          when={layers()}
          fallback={
            <Button primary onClick={() => lay('A')}>
              Lay the first layer
            </Button>
          }
        >
          <For each={LETTERS}>
            {(letter) => (
              <Button
                disabled={stackMistake(layers() + letter) !== null}
                onClick={() => lay(layers() + letter)}
              >
                {`Add ${letter}`}
              </Button>
            )}
          </For>
          <Button disabled={layers().length < 2} onClick={() => lay(layers().slice(0, -1))}>
            Take off
          </Button>
          <Button disabled={!slip()} onClick={() => lay(slip()!)}>
            Slide the upper half
          </Button>
        </Show>
      </div>
      <Show when={layers().length > 1}>
        <Choice<Filling>
          label="Put small atoms in"
          value={filling()}
          options={FILLINGS.map((one) => [one, FILLING_NAMES[one]] as const)}
          onChange={(fill) => lay(layers(), fill)}
        />
      </Show>
      <Show when={known()}>
        {(found) => (
          <p class="result" role="status">
            You have made <strong>{found().name}</strong>.{' '}
            <Show when={found().id}>
              {(id) => (
                <button type="button" class="link" onClick={() => void app.run(`beside ${id()}`)}>
                  Put the real one beside it
                </button>
              )}
            </Show>
          </p>
        )}
      </Show>
      <Show when={stack()}>
        <div class="button-row">
          <Button
            onClick={() =>
              void app.run(
                props.object.view.style === 'space-filling'
                  ? 'style ball-and-stick; bonds on'
                  : 'style space-filling',
              )
            }
          >
            {props.object.view.style === 'space-filling'
              ? 'Make the balls small'
              : 'Full size again'}
          </Button>
          <Button onClick={() => void app.run('fit; look -1 0 0')}>From the side</Button>
        </div>
      </Show>
      <p class="faint">Or start from:</p>
      <ul class="chips">
        <For
          each={
            [
              ['ABC', 'Copper'],
              ['AB', 'Magnesium'],
              ['ABC octahedral', 'Salt'],
              ['ABC tetrahedral-half', 'Zinc blende'],
              ['AB tetrahedral-half', 'Wurtzite'],
              ['AB octahedral', 'Nickel arsenide'],
              ['ABAC', 'Lanthanum'],
              ['ABCACB tetrahedral-half', 'Silicon carbide'],
              ['ABCABCBCABC', 'A fault'],
              ['ABCABCBACB', 'A twin'],
            ] as const
          }
        >
          {([recipe, name]) => (
            <li>
              <button type="button" class="chip" onClick={() => void app.run(`stack ${recipe}`)}>
                {name}
              </button>
            </li>
          )}
        </For>
      </ul>
    </section>
  );
}

/** How much of the space is filled. */
function Fill(props: { object: CrystalObject }) {
  const crystal = () => props.object.crystal;
  const isOneKind = () => crystal().formula.length === 1;
  const filled = createMemo(() =>
    packingEfficiency(crystal(), ({ site }) =>
      radiusOf(
        props.object,
        site,
        props.object.view.radii === 'vdw' ? 'atomic' : props.object.view.radii,
      ),
    ),
  );
  const near = createMemo(() =>
    neighbourhoodOf(crystal(), props.object.view.limits).ofSite(crystal().sites[0]!),
  );
  const percent = () => `${(100 * filled()).toFixed(0)} %`;
  return (
    <section>
      <h3>
        How full is it? <span class="number">{percent()}</span>
      </h3>
      <div class="meter" role="img" aria-label={`${percent()} of the space is filled`}>
        <span style={{ width: `${Math.min(100, 100 * filled())}%` }} />
      </div>
      <Show
        when={isOneKind()}
        fallback={
          <p>
            <Text text="Counted with the sizes that are chosen under Drawing options: as [[ion|ions]], where there are charges." />
          </p>
        }
      >
        <ol class="steps">
          <li>
            Neighbours touch, and are {near()[0]?.distance.toFixed(3)} Å apart. So the radius r is
            half of that: {((near()[0]?.distance ?? 0) / 2).toFixed(3)} Å.
          </li>
          <li>
            One ball has the volume 4/3 π r³ ={' '}
            {((4 / 3) * Math.PI * ((near()[0]?.distance ?? 0) / 2) ** 3).toFixed(2)} Å³.
          </li>
          <li>
            The cell has {count(crystal().atoms.length, 'ball')} in it, and a volume of{' '}
            {crystal().cell.volume.toFixed(2)} Å³. Together the balls fill {percent()}.
          </li>
        </ol>
      </Show>
      <p class="faint">
        For comparison: close packing 74 %, iron 68 %, a simple cube 52 %, diamond 34 %.
      </p>
    </section>
  );
}

interface Fit {
  readonly n: number;
  readonly name: string;
  /** The ratio at which the large ones just touch each other. */
  readonly limit: number;
  /** Where large ones are in the cut that is drawn, in radii from the middle, for the least distance. */
  readonly at: readonly (readonly [number, number])[];
}

const S = Math.SQRT1_2;
const T = 1 / Math.sqrt(3);
const FITS: readonly Fit[] = [
  {
    n: 3,
    name: 'three in a triangle',
    limit: 0.155,
    at: [
      [0, -1],
      [0.866, 0.5],
      [-0.866, 0.5],
    ],
  },
  {
    n: 4,
    name: 'four in a tetrahedron',
    limit: 0.225,
    at: [
      [Math.sqrt(2 / 3), T],
      [-Math.sqrt(2 / 3), T],
    ],
  },
  {
    n: 6,
    name: 'six in an octahedron',
    limit: 0.414,
    at: [
      [S, S],
      [-S, S],
      [S, -S],
      [-S, -S],
    ],
  },
  {
    n: 8,
    name: 'eight in a cube',
    limit: 0.732,
    at: [
      [Math.sqrt(2 / 3), T],
      [-Math.sqrt(2 / 3), T],
      [Math.sqrt(2 / 3), -T],
      [-Math.sqrt(2 / 3), -T],
    ],
  },
];

/** Grow the small ion, and see how many large ones fit around it. */
function Ratio() {
  const [ratio, setRatio] = createSignal(0.5);
  const [n, setN] = createSignal(6);
  const fit = () => FITS.find((one) => one.n === n())!;
  const best = () => {
    const now = ratio();
    return FITS.findLast(({ limit }) => limit <= now) ?? FITS[0]!;
  };
  // The large ones have radius 1. They can't come nearer than where they touch each other.
  const far = () => Math.max(1 + ratio(), 1 + fit().limit);
  const isLoose = () => ratio() < fit().limit - 0.004;
  return (
    <section>
      <h2>How many fit around a small one?</h2>
      <p>
        <Text text="Change the size of the small ion. This is a cut through its middle; the number is the [[radius-ratio|radius ratio]]." />
      </p>
      <svg
        class="ratio"
        viewBox="-3.2 -2.5 6.4 5"
        role="img"
        aria-label={`${fit().name}, ratio ${ratio().toFixed(2)}: ${isLoose() ? 'the small one rattles' : 'all touch the small one'}`}
      >
        <For each={fit().at}>
          {([x, y]) => <circle cx={x * far()} cy={y * far()} r={1} class="ratio-large" />}
        </For>
        <circle cx={0} cy={0} r={ratio()} class={['ratio-small', { loose: isLoose() }]} />
      </svg>
      <Slider
        label="Small ÷ large"
        min={0.1}
        max={1}
        step={0.005}
        value={ratio()}
        text={ratio().toFixed(2)}
        onInput={setRatio}
      />
      <div class="chips" role="group" aria-label="How many are around it">
        <For each={FITS}>
          {(one) => (
            <button
              type="button"
              class="chip"
              aria-pressed={n() === one.n ? 'true' : 'false'}
              onClick={() => setN(one.n)}
            >
              {one.n}
            </button>
          )}
        </For>
      </div>
      <p role="status">
        {isLoose()
          ? `With ${fit().name}, the large ones touch each other and the small one rattles about. Fewer would fit better.`
          : best().n > fit().n
            ? `It touches all ${fit().n}, but there is room for ${best().n}. More neighbours hold it better.`
            : `The best fit: ${fit().name}. Each touches the small one.`}
      </p>
      <details>
        <summary>How good is this rule?</summary>
        <p>
          It is a first guess. Ions aren’t hard balls, and their radii depend on who measures. Among
          simple one-to-one salts it is wrong about a third of the time or more: by the rule,
          lithium iodide should have four neighbours and potassium fluoride eight, but both have the
          structure of salt, with six.
        </p>
      </details>
    </section>
  );
}
