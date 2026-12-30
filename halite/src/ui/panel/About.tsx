import { createMemo, createSignal, For, Show } from 'solid-js';
import { findEntry, isGlass, LIBRARY, type LibraryEntry } from '../../data/library';
import { mainPacking } from '../../crystal';
import { countCell, densitySteps } from '../../model/count';
import {
  BONDING,
  bondingOf,
  CENTRINGS,
  describeFormula,
  elementName,
  formulaInWords,
  SYSTEMS,
} from '../../model/describe';
import { calmestShape, grainFaces, sidesFrom } from '../../model/grain';
import { Habit } from './Habit';
import { Symmetry } from './Symmetry';
import { questionsFor, type Quiz } from '../../model/questions';
import type { CrystalObject } from '../../model/types';
import { useApp } from '../../state/app';
import { capital, count, list, subscripts } from '../../util/text';
import { Button } from '../primitives/Button';
import { Term, Text } from './Term';

const entryOf = (object: CrystalObject): LibraryEntry | null =>
  object.source.kind === 'library' ? findEntry(object.source.id) : null;

/** What this material is, where it's met, and what to notice. In plain words first. */
export function About(props: { object: CrystalObject }) {
  const app = useApp();
  const crystal = () => props.object.crystal;
  const entry = createMemo(() => entryOf(props.object));
  const bonding = createMemo(() => BONDING[bondingOf(crystal())]);
  return (
    <div class="card-stack">
      <section>
        <h2>{crystal().name}</h2>
        <p class="formula">
          {describeFormula(crystal())}
          <span>{formulaInWords(crystal())}</span>
        </p>
        <Show
          when={entry()}
          fallback={
            <p>
              {props.object.source.kind === 'file'
                ? 'Opened from your computer. It stays there.'
                : ''}
            </p>
          }
        >
          {(known) => (
            <>
              <p>{known().everyday}</p>
              <p>{known().notice}</p>
            </>
          )}
        </Show>
      </section>
      <section>
        <h3>What holds it together</h3>
        <p>{isGlass(props.object) ? bonding().text.replace('crystal', 'piece') : bonding().text}</p>
      </section>
      <Next object={props.object} />
      <Show when={!isGlass(props.object)} fallback={<NoCrystal object={props.object} />}>
        <Counting object={props.object} />
        <Grain object={props.object} />
        <Symmetry object={props.object} />
        <Families object={props.object} />
        <Check object={props.object} />
        <Deeper object={props.object} entry={entry()} run={(text) => void app.run(text)} />
      </Show>
    </div>
  );
}

/** What there is to say about a solid without order. */
function NoCrystal(props: { object: CrystalObject }) {
  const app = useApp();
  return (
    <>
      <Families object={props.object} />
      <section>
        <h3>Why it isn’t a crystal</h3>
        <p>
          <Text text="A [[glass]] is a melt that became stiff before its atoms could find their places. Neighbours are where they should be, but a few atoms further on, nobody can say where the next one is." />
        </p>
        <div class="button-row">
          <Button onClick={() => void app.run('tour glass')}>Compare it with quartz</Button>
        </div>
      </section>
      <section>
        <h3>Where this one is from</h3>
        <p>
          Nobody can measure where each atom of a glass is. A computer made this piece of{' '}
          {props.object.crystal.atoms.length} atoms, with the density, bond lengths and angles of
          real silica. The box is about {(props.object.crystal.cell.parameters.a / 10).toFixed(1)}{' '}
          nanometres wide. If you make it grow, the same box comes again, which real glass wouldn’t
          do.
        </p>
      </section>
    </>
  );
}

/** Things to try, from what is in the structure. */
function Next(props: { object: CrystalObject }) {
  const app = useApp();
  const ideas = createMemo(() => {
    const { crystal, view } = props.object;
    const packing = mainPacking(crystal);
    const cation = crystal.sites.find(({ charge }) => (charge ?? 0) > 0);
    const all: { text: string; run: string }[] = [];
    if (view.style !== 'space-filling')
      all.push({ text: 'See the atoms at their full size', run: 'style space-filling' });
    else all.push({ text: 'Make the atoms small, to look in', run: 'style ball-and-stick' });
    if (
      cation &&
      view.polyhedra.length === 0 &&
      !crystal.sites.some(({ element }) => element === 'H')
    ) {
      all.push({
        text: `Draw the solids around ${elementName(cation.element)}`,
        run: 'style ball-and-stick; polyhedra cations',
      });
    }
    if (packing && view.scheme !== 'layer')
      all.push({ text: `Find the layers of ${elementName(packing.element)}`, run: 'layers on' });
    if (packing && view.holes.length === 0)
      all.push({ text: 'Mark the gaps between them', run: 'holes both' });
    all.push({ text: 'Show its X-ray pattern', run: 'peaks' });
    return all.slice(0, 4);
  });
  return (
    <section>
      <h3>What to try</h3>
      <ul class="ideas">
        <For each={ideas()} keyed={({ text }) => text}>
          {(idea) => (
            <li>
              <button type="button" class="idea" onClick={() => void app.run(idea().run)}>
                {idea().text}
              </button>
            </li>
          )}
        </For>
      </ul>
    </section>
  );
}

const whole = (n: number) =>
  Math.abs(n - Math.round(n)) < 0.01 ? String(Math.round(n)) : n.toFixed(2);

/** How the atoms at the sides of the cell add up to the formula. */
function Counting(props: { object: CrystalObject }) {
  const app = useApp();
  const crystal = () => props.object.crystal;
  const rows = createMemo(() => countCell(crystal()));
  const density = createMemo(() => densitySteps(crystal()));
  const kinds = [
    ['corner', 'Corners', '⅛'],
    ['edge', 'Edges', '¼'],
    ['face', 'Faces', '½'],
    ['inside', 'Inside', '1'],
  ] as const;
  const used = () => kinds.filter(([key]) => rows().some((row) => row[key] > 0));
  const science = (x: number) => {
    const [digits, power] = x.toExponential(3).split('e');
    return (
      <>
        {digits} × 10<sup>{power!.replace('-', '−').replace('+', '')}</sup>
      </>
    );
  };
  return (
    <section>
      <h3>Count what is in the box</h3>
      <p>
        <Text text="Atoms at the sides of the [[unit-cell|unit cell]] are shared with the boxes next to it. Only a part of each belongs here." />
      </p>
      <table class="table">
        <thead>
          <tr>
            <th scope="col">Atom</th>
            <For each={used()}>
              {([, name, share]) => (
                <th scope="col" class="number">
                  {name}
                  <br />× {share}
                </th>
              )}
            </For>
            <th scope="col" class="number">
              Sum
            </th>
          </tr>
        </thead>
        <tbody>
          <For each={rows()} keyed={({ element }) => element}>
            {(row) => (
              <tr>
                <th scope="row">{capital(elementName(row().element))}</th>
                <For each={used()}>{([key]) => <td class="number">{row()[key] || '–'}</td>}</For>
                <td class="number">
                  <strong>{whole(row().total)}</strong>
                </td>
              </tr>
            )}
          </For>
        </tbody>
      </table>
      <p>
        That is {count(crystal().z, 'time')} {describeFormula(crystal())} in each cell.
      </p>
      <div class="button-row">
        <Button onClick={() => void app.run('repeat 1 1 1; style space-filling; trim on')}>
          Cut them at the box
        </Button>
        <Button onClick={() => void app.run('repeat 1 1 1; trim off; label share')}>
          Write the shares
        </Button>
      </div>
      <details>
        <summary>From here to the density</summary>
        <ol class="steps">
          <li>
            Mass of what is in the cell:{' '}
            {density()
              .masses.map(({ symbol, n, mass }) => `${whole(n)} × ${mass.toFixed(2)} (${symbol})`)
              .join(' + ')}{' '}
            = {density().molar.toFixed(1)} units
          </li>
          <li>In grams, divided by 6.022 × 10²³: {science(density().grams)} g</li>
          <li>Volume of the cell: {science(density().volume)} cm³</li>
          <li>
            One divided by the other: <strong>{density().density.toFixed(2)} g/cm³</strong>
          </li>
        </ol>
        <p>
          A litre of it would weigh {density().density.toFixed(1)} kilograms. A litre of water
          weighs one.
        </p>
      </details>
    </section>
  );
}

const SIZES = [1, 2, 4, 6] as const;

/** From one cell to something you can see. */
function Grain(props: { object: CrystalObject }) {
  const app = useApp();
  const crystal = () => props.object.crystal;
  const faces = createMemo(() => {
    const known = entryOf(props.object)?.faces;
    if (known && grainFaces(crystal(), sidesFrom(known)).length >= 4) return true;
    return calmestShape(crystal()) !== null;
  });
  const most = () => SIZES.filter((n) => crystal().atoms.length * n ** 3 <= 30_000);
  const edge = () => crystal().cell.parameters.a / 10;
  const steps = () => most().length + (faces() ? 1 : 0);
  const at = () => {
    const { view } = props.object;
    if (view.grain) return steps() - 1;
    return Math.max(
      0,
      most().findLastIndex((n) => n <= view.repeat[0]),
    );
  };
  const across = () => Math.round(5e5 / edge() / 1e4) * 1e4;
  return (
    <section>
      <h3>Zoom out to the grain</h3>
      <input
        type="range"
        class="wide-range"
        aria-label="From one cell to a grain"
        min={0}
        max={steps() - 1}
        step={1}
        value={at()}
        aria-valuetext={
          props.object.view.grain
            ? 'a whole grain'
            : `${props.object.view.repeat[0]} cells along each edge`
        }
        onInput={(event) => {
          const n = most()[event.currentTarget.valueAsNumber];
          void app.run(n ? `repeat ${n} ${n} ${n}` : 'grain on', { merge: 'zoom-out' });
        }}
      />
      <p>
        <Show
          when={props.object.view.grain}
          fallback={
            <>
              {count(props.object.view.repeat[0], 'cell')} along a:{' '}
              {(props.object.view.repeat[0] * edge()).toFixed(1)} nanometres wide. A hair is about
              70,000 nanometres thick.
            </>
          }
        >
          A crystal half a millimetre wide: about {across().toLocaleString('en-US')} cells along
          each edge.
        </Show>
      </p>
      <Show when={props.object.view.grain}>
        {(sides) => <Habit object={props.object} sides={sides()} />}
      </Show>
    </section>
  );
}

/** Others with the same arrangement, and other arrangements of the same atoms. */
function Families(props: { object: CrystalObject }) {
  const app = useApp();
  const entry = () => entryOf(props.object);
  const alike = () => LIBRARY.filter((one) => one.type === entry()?.type && one.id !== entry()?.id);
  const siblings = () =>
    LIBRARY.filter((one) => one.formula === entry()?.formula && one.id !== entry()?.id);
  const Row = (row: { title: string; all: readonly LibraryEntry[] }) => (
    <Show when={row.all.length > 0}>
      <p>{row.title}</p>
      <ul class="chips">
        <For each={row.all}>
          {(one) => (
            <li>
              <button
                type="button"
                class="chip"
                title={`Put ${one.name} beside it`}
                onClick={() => void app.run(`beside ${one.id}`)}
              >
                {one.name} <span>{subscripts(one.formula)}</span>
              </button>
            </li>
          )}
        </For>
      </ul>
    </Show>
  );
  return (
    <Show when={alike().length + siblings().length > 0}>
      <section>
        <h3>Relatives</h3>
        <Row title="Arranged the same way, with other atoms:" all={alike()} />
        <Row title="The same atoms, arranged differently:" all={siblings()} />
        <p class="faint">Pick one to see both side by side.</p>
      </section>
    </Show>
  );
}

/** Short questions, with answers from the crystal on the screen. */
function Check(props: { object: CrystalObject }) {
  const questions = createMemo(() => questionsFor(props.object), {
    equals: (p, q) => JSON.stringify(p) === JSON.stringify(q),
  });
  return (
    <section>
      <h3>Check yourself</h3>
      <ol class="quizzes">
        <For each={questions()} keyed={({ id }) => `${props.object.name} ${id}`}>
          {(question) => <Question quiz={question()} />}
        </For>
      </ol>
    </section>
  );
}

export function Question(props: {
  quiz: Pick<Quiz, 'text' | 'choices' | 'right' | 'because'> & { readonly show?: string };
}) {
  const app = useApp();
  const [chosen, setChosen] = createSignal<string | null>(null);
  const isRight = () => chosen() === props.quiz.right;
  return (
    <li class="quiz">
      <p>{props.quiz.text}</p>
      <div class="chips" role="group" aria-label="Answers">
        <For each={props.quiz.choices}>
          {(choice) => (
            <button
              type="button"
              class={[
                'chip',
                {
                  right: chosen() === choice && isRight(),
                  wrong: chosen() === choice && !isRight(),
                },
              ]}
              aria-pressed={chosen() === choice ? 'true' : 'false'}
              onClick={() => setChosen(choice)}
            >
              {choice}
            </button>
          )}
        </For>
      </div>
      <p role="status" class="quiz-answer">
        <Show when={chosen()}>
          <Show when={isRight()} fallback={<>Not quite. Have a look and try again. </>}>
            <strong>Yes.</strong> {props.quiz.because}{' '}
          </Show>
          <Show when={props.quiz.show}>
            {(show) => (
              <button type="button" class="link" onClick={() => void app.run(show())}>
                Show me
              </button>
            )}
          </Show>
        </Show>
      </p>
    </li>
  );
}

/** The formal side of it. */
function Deeper(props: {
  object: CrystalObject;
  entry: LibraryEntry | null;
  run: (text: string) => void;
}) {
  const crystal = () => props.object.crystal;
  const { round } = Math;
  const edges = () => {
    const { a, b, c } = crystal().cell.parameters;
    return [
      `a = ${a.toFixed(3)}`,
      ...(b === a ? [] : [`b = ${b.toFixed(3)}`]),
      ...(c === a ? [] : [`c = ${c.toFixed(3)}`]),
    ].join(', ');
  };
  const angles = () => {
    const { alpha, beta, gamma } = crystal().cell.parameters;
    return alpha === 90 && beta === 90 && gamma === 90
      ? 'all 90°'
      : `α = ${round(alpha * 100) / 100}°, β = ${round(beta * 100) / 100}°, γ = ${round(gamma * 100) / 100}°`;
  };
  const charges = () => [
    ...new Map(
      crystal().sites.flatMap(({ element, charge }) =>
        charge ? [[element, charge] as const] : [],
      ),
    ),
  ];
  return (
    <details class="deeper">
      <summary>Go deeper</summary>
      <dl class="facts">
        <Show when={props.entry?.type}>
          {(type) => (
            <div>
              <dt>
                <Term id="structure-type" />
              </dt>
              <dd>{type()}</dd>
            </div>
          )}
        </Show>
        <div>
          <dt>
            <Term id="crystal-system" />
          </dt>
          <dd title={SYSTEMS[crystal().system].text}>{SYSTEMS[crystal().system].name}</dd>
        </div>
        <div>
          <dt>
            <Term id="centring" />
          </dt>
          <dd title={CENTRINGS[crystal().centring].text}>
            {capital(CENTRINGS[crystal().centring].name)} ({crystal().centring})
          </dd>
        </div>
        <Show when={crystal().spaceGroup}>
          {(group) => (
            <div>
              <dt>
                <Term id="space-group" />
              </dt>
              <dd>
                {group().name}, no. {group().number}
              </dd>
            </div>
          )}
        </Show>
        <div>
          <dt>Edges in Å</dt>
          <dd>{edges()}</dd>
        </div>
        <div>
          <dt>Angles</dt>
          <dd>{angles()}</dd>
        </div>
        <div>
          <dt>Volume</dt>
          <dd>{crystal().cell.volume.toFixed(1)} Å³</dd>
        </div>
        <div>
          <dt>
            <Term id="formula-units" />
          </dt>
          <dd>{crystal().z}</dd>
        </div>
        <div>
          <dt>
            <Term id="density" />
          </dt>
          <dd>{crystal().density.toFixed(2)} g/cm³</dd>
        </div>
        <Show when={charges().length > 0}>
          <div>
            <dt>
              <Term id="charge">charges</Term>
              {crystal().chargesGuessed ? ' (a guess)' : ''}
            </dt>
            <dd>
              {list(
                charges().map(
                  ([element, charge]) =>
                    `${element} ${charge > 0 ? '+' : '−'}${Math.abs(round(charge * 100) / 100)}`,
                ),
              )}
            </dd>
          </div>
        </Show>
      </dl>
      <h3>From the file to the cell</h3>
      <p>
        The file lists {count(crystal().sites.length, 'atom')}. Its{' '}
        {count(crystal().operations.length, 'symmetry operation')} make{' '}
        {count(crystal().atoms.length, 'atom')} out of{' '}
        {crystal().sites.length === 1 ? 'it' : 'them'}.
      </p>
      <div class="button-row">
        <Button onClick={() => props.run('repeat 1 1 1; unique on')}>Only the listed atoms</Button>
        <Button onClick={() => props.run('unique off')}>Now apply symmetry</Button>
      </div>
      <Show when={crystal().citation}>
        {(citation) => (
          <p class="faint">
            Source: {citation()}
            <Show when={crystal().cod}>
              {(cod) => (
                <>
                  {' '}
                  <a
                    href={`https://www.crystallography.net/cod/${cod()}.html`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    COD {cod()}
                  </a>
                </>
              )}
            </Show>
          </p>
        )}
      </Show>
    </details>
  );
}
