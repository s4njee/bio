import { createMemo, For, Loading, Show } from 'solid-js';
import {
  type Atom,
  ELEMENTS,
  length,
  lengthSpread,
  operationsFromHall,
  shakingOf,
  siteSymmetry,
  summarize,
  valenceSum,
  type Vec3,
  wyckoffLetter,
} from '../../crystal';
import { isGlass } from '../../data/library';
import { inHeme, proteinWith } from '../../data/proteins';
import { neighbourhoodOf, placeFromKey, placeIn, placesOf, radiusOf } from '../../model/atoms';
import { elementName, shapeAround } from '../../model/describe';
import { joinsOf } from '../../model/joins';
import { measure } from '../../model/scene';
import { select, SelectionError } from '../../model/selection';
import type { CrystalObject } from '../../model/types';
import { useApp } from '../../state/app';
import { capital, count, list, numberWord } from '../../util/text';
import { Button } from '../primitives/Button';
import { Choice, Slider } from '../DrawingOptions';
import { Term, Text } from './Term';

/** The one atom that is selected, if it is only one. */
function selectedAtom(object: CrystalObject, names: Readonly<Record<string, string>>) {
  if (!object.view.selection) return null;
  try {
    const keys = [...select(object.view.selection, object, placesOf(object), names)];
    return keys.length === 1 ? placeIn(object, keys[0]!) : null;
  } catch (error) {
    if (error instanceof SelectionError) return null;
    throw error;
  }
}

/** An atom and who is around it, and the same for the whole structure. */
export function Atoms(props: { object: CrystalObject }) {
  const app = useApp();
  const crystal = () => props.object.crystal;
  const place = createMemo(() => selectedAtom(props.object, app.model().names));
  const hood = createMemo(() => neighbourhoodOf(crystal(), props.object.view.limits));
  const rows = createMemo(() =>
    crystal().sites.map((site) => {
      const atom = crystal().atoms.find((one) => one.site === site)!;
      const neighbours = hood().of(atom);
      return {
        site,
        atom,
        neighbours,
        groups: summarize(neighbours),
        shape: shapeAround(crystal(), atom.position, neighbours),
      };
    }),
  );
  return (
    <div class="card-stack">
      <Show
        when={place()}
        fallback={
          <section>
            <h2>Atoms and their neighbours</h2>
            <p>Click an atom in the picture to see who is next to it.</p>
          </section>
        }
      >
        {(at) => (
          <NeighbourCard
            object={props.object}
            atom={at().atom}
            atomKey={at().key}
            fraction={at().fraction}
          />
        )}
      </Show>
      <Show when={isGlass(props.object)}>
        <section>
          <h3>No two places are the same</h3>
          <p>
            In a crystal there are a few kinds of places, and all others are copies of them. Here
            each of the {crystal().atoms.length} atoms has its own surroundings. The first are:
          </p>
        </section>
      </Show>
      <section>
        <h3 hidden={isGlass(props.object)}>Every kind of place</h3>
        <p hidden={isGlass(props.object)}>
          <Text text="A [[site]] is a place, with all its copies." />
        </p>
        <div class="table-scroll">
          <table class="table">
            <thead>
              <tr>
                <th scope="col">Site</th>
                <th scope="col" class="number">
                  In a cell
                </th>
                <th scope="col">
                  <Term id="neighbours">Neighbours</Term>
                </th>
                <th scope="col">Shape</th>
              </tr>
            </thead>
            <tbody>
              <For each={isGlass(props.object) ? rows().slice(0, 8) : rows()}>
                {({ site, atom, groups, shape }) => (
                  <tr>
                    <th scope="row">
                      <button
                        type="button"
                        class="link"
                        onClick={() => void app.run(`select ${atom.index}@0:0:0`)}
                      >
                        {site.label}
                      </button>
                    </th>
                    <td class="number">{site.multiplicity}</td>
                    <td>
                      {groups
                        .map(
                          ({ element, count: n, mean }) => `${n} ${element}, ${mean.toFixed(2)} Å`,
                        )
                        .join('; ') || 'none near'}
                    </td>
                    <td>{shape?.name ?? '–'}</td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </div>
      </section>
      <Mistakes object={props.object} />
      <Show when={!isGlass(props.object)}>
        <Fit object={props.object} />
      </Show>
      <Solids object={props.object} />
      <Limits object={props.object} />
      <Measurements object={props.object} />
    </div>
  );
}

function NeighbourCard(props: {
  object: CrystalObject;
  atom: Atom;
  atomKey: string;
  fraction: Vec3;
}) {
  const app = useApp();
  const crystal = () => props.object.crystal;
  const site = () => props.atom.site;
  const neighbours = createMemo(() =>
    neighbourhoodOf(crystal(), props.object.view.limits).of(props.atom),
  );
  const groups = createMemo(() => summarize(neighbours()));
  const shape = createMemo(() => shapeAround(crystal(), props.atom.position, neighbours()));
  const letter = createMemo(async () => {
    const now = crystal();
    const atom = now.atoms[props.atom.index]!;
    if (!now.spaceGroup) return null;
    const { WYCKOFF_TABLE } = await import('../../crystal/wyckoff-table');
    return wyckoffLetter(now, atom, WYCKOFF_TABLE, operationsFromHall(now.spaceGroup.hall));
  });
  /** The least and the most, along whichever way that is. */
  const shaking = createMemo(() => {
    const axes = shakingOf(crystal(), crystal().atoms[props.atom.index]!);
    if (!axes) return null;
    const [most, , least] = axes.map((axis) => length(axis).toFixed(2));
    return most === least ? `${most} Å` : `${least} to ${most} Å`;
  });
  return (
    <section>
      <h2>
        {capital(elementName(site().element))} <span class="faint">{site().label}</span>
      </h2>
      <Show
        when={groups().length > 0}
        fallback={<p>Nothing is near enough to be its neighbour.</p>}
      >
        <p>
          It has {numberWord(neighbours().length)}{' '}
          <Term id="neighbours">
            nearest {neighbours().length === 1 ? 'neighbour' : 'neighbours'}
          </Term>
          :{' '}
          {list(
            groups().map(({ element, count: n }) => `${numberWord(n)} ${elementName(element)}`),
          )}
          .{' '}
          <Show when={shape()}>
            {(one) => (
              <>
                {neighbours().length === 2 ? 'Together they make' : 'They sit at the corners of'}{' '}
                {one().phrase}
                {one().deviation > 3 ? ', a little bent' : ''}.
              </>
            )}
          </Show>
        </p>
        <dl class="facts">
          <For each={groups()}>
            {({ element, count: n, nearest, farthest }) => (
              <div>
                <dt>
                  {n} × {elementName(element)}
                </dt>
                <dd>
                  {nearest.toFixed(3)}
                  {farthest - nearest > 0.002 ? ` to ${farthest.toFixed(3)}` : ''} Å away
                </dd>
              </div>
            )}
          </For>
          <div>
            <dt>Its radius here</dt>
            <dd>{radiusOf(props.object, site(), props.object.view.radii).toFixed(2)} Å</dd>
          </div>
          <div>
            <dt>
              <Term id="fraction">Place in the cell</Term>
            </dt>
            <dd>{props.fraction.map((x) => x.toFixed(3)).join(', ')}</dd>
          </div>
          <Show when={shaking()}>
            {(axes) => (
              <div>
                <dt>
                  <Term id="shaking">It shakes by about</Term>
                </dt>
                <dd>{axes()}</dd>
              </div>
            )}
          </Show>
          <div>
            <dt>
              <Term id="site-symmetry">Symmetry of its place</Term>
            </dt>
            <dd>{siteSymmetry(crystal(), props.atom).symbol}</dd>
          </div>
          <Loading>
            <Show when={letter()}>
              {(name) => (
                <div>
                  <dt>
                    <Term id="wyckoff">Wyckoff position</Term>
                  </dt>
                  <dd>{name()}</dd>
                </div>
              )}
            </Show>
          </Loading>
        </dl>
      </Show>
      <div class="button-row">
        <Button
          onClick={() =>
            void app.run(props.object.view.isolated ? 'isolate off' : `isolate ${props.atomKey}`)
          }
        >
          {props.object.view.isolated ? 'Show all again' : 'Only these'}
        </Button>
        <Button onClick={() => void app.run(`fit ${props.atomKey}`)}>Go closer</Button>
      </div>
      <Mistake object={props.object} atom={props.atom} atomKey={props.atomKey} />
      <Show when={proteinWith(site().element)}>
        {(protein) => (
          <details>
            <summary>{capital(elementName(site().element))} in living things</summary>
            <p>{protein().text}</p>
            <p>
              <a href={inHeme(protein().entry)} target="_blank" rel="noreferrer">
                See {protein().name} in Heme
              </a>
              , our viewer for proteins. It opens in a new tab.
            </p>
          </details>
        )}
      </Show>
    </section>
  );
}

/** Elements that are really found in the place of others. */
const GUESTS: Readonly<Record<string, readonly string[]>> = {
  Si: ['P', 'B', 'As', 'Ge'],
  C: ['N', 'B'],
  Al: ['Cr', 'Fe', 'Ti'],
  Na: ['K', 'Ag', 'Ca'],
  Cl: ['Br', 'I'],
  K: ['Na', 'Tl'],
  Fe: ['Ni', 'Cr', 'Mn'],
  Cu: ['Zn', 'Sn', 'Au'],
  Au: ['Cu', 'Ag'],
  Zn: ['Mn', 'Al', 'Cu'],
  S: ['Se', 'O'],
  Ga: ['Al', 'In', 'Mg'],
  As: ['P', 'Si'],
  Ti: ['Nb', 'Zr'],
  Ca: ['Sr', 'Mg', 'Eu'],
  O: ['F', 'N'],
};

/** Takes out one atom, or puts another element in its place. */
function Mistake(props: { object: CrystalObject; atom: Atom; atomKey: string }) {
  const app = useApp();
  const own = () => placeFromKey(props.object.crystal, props.atomKey)!.atom.site.element;
  const options = createMemo((): (readonly [string, string])[] => {
    const first = GUESTS[own()] ?? [];
    const nameOf = (symbol: string) => [symbol, capital(elementName(symbol))] as const;
    const others = [...ELEMENTS.keys()]
      .filter((symbol) => symbol !== own() && !first.includes(symbol))
      .map(nameOf)
      .sort((p, q) => p[1].localeCompare(q[1]));
    return [nameOf(own()), ...first.map(nameOf), ...others];
  });
  return (
    <details>
      <summary>Make a mistake here</summary>
      <p>
        <Text text="No real crystal is perfect. Change this one atom, and leave all others as they are. It is called a [[defect]]." />
      </p>
      <Choice<string>
        label="The atom here"
        value={props.atom.site.element}
        options={options()}
        onChange={(element) => void app.run(`defect swap ${props.atomKey} ${element}`)}
      />
      <Button onClick={() => void app.run(`defect remove ${props.atomKey}`)}>Take it out</Button>
    </details>
  );
}

/** What isn't as the pattern says, and how rare that makes it. */
function Mistakes(props: { object: CrystalObject }) {
  const app = useApp();
  const defects = () => props.object.view.defects;
  const all = () => {
    const { crystal } = props.object;
    const nameAt = (key: string) => elementName(placeFromKey(crystal, key)!.atom.site.element);
    return [
      ...defects().missing.map((key) => `One ${nameAt(key)} is missing.`),
      ...Object.entries(defects().swapped).map(
        ([key, element]) => `${capital(elementName(element))} is in the place of ${nameAt(key)}.`,
      ),
      ...defects().added.map(({ element }) => `One ${elementName(element)} is between the others.`),
    ];
  };
  const total = () =>
    props.object.crystal.atoms.length * props.object.view.repeat.reduce((n, m) => n * m, 1);
  return (
    <Show when={all().length > 0}>
      <section>
        <h3>
          <Term id="defect">Mistakes in the pattern</Term>
        </h3>
        <ul class="plain-list">
          <For each={all()}>{(line) => <li>{line}</li>}</For>
        </ul>
        <p>
          That is {all().length} in about {total().toLocaleString('en-US')} atoms. In most real
          crystals such mistakes are far rarer.
        </p>
        <Button onClick={() => void app.run('defect off')}>Mend the crystal</Button>
      </section>
    </Show>
  );
}

/** Whether the distances around each ion suit its charge. */
function Fit(props: { object: CrystalObject }) {
  const rows = createMemo(() => {
    const { crystal, view } = props.object;
    const hood = neighbourhoodOf(crystal, view.limits);
    return crystal.sites.flatMap((site) => {
      const atom = crystal.atoms.find((one) => one.site === site)!;
      const sum = valenceSum(crystal, atom);
      return sum === null
        ? []
        : [{ site, sum, charge: Math.abs(site.charge!), spread: lengthSpread(hood.of(atom)) }];
    });
  });
  return (
    <Show when={rows().length > 0}>
      <details>
        <summary>Do the ions fit their places?</summary>
        <p>
          <Text text="A short bond is a strong one. Give each bond a strength by its length, add up those around an ion, and you should get its [[charge]]. Much more means that the ion is squeezed, and much less that it has too much room." />
        </p>
        <div class="table-scroll">
          <table class="table">
            <thead>
              <tr>
                <th scope="col">Site</th>
                <th scope="col" class="number">
                  Charge
                </th>
                <th scope="col" class="number">
                  Sum of bonds
                </th>
                <th scope="col" class="number">
                  Uneven by
                </th>
              </tr>
            </thead>
            <tbody>
              <For each={rows()} keyed={({ site }) => site.label}>
                {(row) => (
                  <tr>
                    <th scope="row">{row().site.label}</th>
                    <td class="number">{Math.round(row().charge * 100) / 100}</td>
                    <td class="number">{row().sum.toFixed(2)}</td>
                    <td class="number">{row().spread.toFixed(0)} %</td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </div>
        <p class="faint">
          This is the bond-valence rule. “Uneven by” is how much the distances to the neighbours
          differ. The rule is made for ions, and is far off where electrons are shared, as in
          pyrite.
        </p>
      </details>
    </Show>
  );
}

/** Polyhedra, around one kind of ion or the other, and how they are joined. */
function Solids(props: { object: CrystalObject }) {
  const app = useApp();
  const crystal = () => props.object.crystal;
  const shown = () => props.object.view.polyhedra;
  const joins = createMemo(() => joinsOf(crystal(), shown(), props.object.view.limits));
  const has = (sign: number) => crystal().sites.some(({ charge }) => (charge ?? 0) * sign > 0);
  return (
    <section>
      <h3>As solids</h3>
      <p>
        <Text text="Join the neighbours of an atom, and you get a [[polyhedron|solid]]. Crowded crystals become much clearer." />
      </p>
      <div class="button-row">
        <Show
          when={has(1)}
          fallback={
            <Button onClick={() => void app.run('polyhedra cations')}>Around each atom</Button>
          }
        >
          <Button onClick={() => void app.run('style ball-and-stick; polyhedra cations')}>
            Around positive ions
          </Button>
          <Button onClick={() => void app.run('style ball-and-stick; polyhedra anions')}>
            Around negative ions
          </Button>
        </Show>
        <Show when={shown().length > 0}>
          <Button onClick={() => void app.run('polyhedra off')}>None</Button>
        </Show>
      </div>
      <Show when={shown().length > 0}>
        <ul class="plain-list">
          <For each={[...joins()]}>
            {([label, { corners, edges, faces }]) => (
              <li>
                The solid around {label} shares{' '}
                {list(
                  [
                    corners > 0 ? `a corner with ${corners} others` : '',
                    edges > 0 ? `an edge with ${edges}` : '',
                    faces > 0 ? `a face with ${faces}` : '',
                  ].filter(Boolean),
                ) || 'nothing with others'}
                .
              </li>
            )}
          </For>
        </ul>
      </Show>
    </section>
  );
}

/** How long a bond may be, for each pair that has bonds. */
function Limits(props: { object: CrystalObject }) {
  const app = useApp();
  const pairs = createMemo(() => {
    const hood = neighbourhoodOf(props.object.crystal, props.object.view.limits);
    const all = new Map<string, { p: string; q: string; farthest: number }>();
    for (const site of props.object.crystal.sites) {
      for (const { element, farthest } of summarize(hood.ofSite(site))) {
        const [p, q] = [site.element, element].sort() as [string, string];
        const known = all.get(`${p}-${q}`);
        all.set(`${p}-${q}`, { p, q, farthest: Math.max(known?.farthest ?? 0, farthest) });
      }
    }
    for (const key of Object.keys(props.object.view.limits)) {
      const [p, q] = key.split('-') as [string, string];
      if (!all.has(key)) all.set(key, { p, q, farthest: 0 });
    }
    return [...all].map(([key, pair]) => ({ key, ...pair }));
  });
  return (
    <details>
      <summary>Which atoms count as neighbours</summary>
      <p>Halite stops at the largest gap in the distances. Move a slider to decide it yourself.</p>
      <For each={pairs()} keyed={({ key }) => key}>
        {(pair) => (
          <Slider
            label={`${pair().p} to ${pair().q}`}
            min={1}
            max={4.5}
            step={0.05}
            value={props.object.view.limits[pair().key] ?? pair().farthest}
            text={`${(props.object.view.limits[pair().key] ?? pair().farthest).toFixed(2)} Å`}
            onInput={(limit) =>
              void app.run(`bonds ${pair().p} ${pair().q} ${limit}`, {
                merge: `bonds ${pair().key}`,
              })
            }
          />
        )}
      </For>
      <Show when={Object.keys(props.object.view.limits).length > 0}>
        <Button onClick={() => void app.run('bonds reset')}>Let Halite decide</Button>
      </Show>
    </details>
  );
}

function Measurements(props: { object: CrystalObject }) {
  const app = useApp();
  const rows = () =>
    props.object.view.measurements.map((keys) => {
      const places = keys.map((key) => placeFromKey(props.object.crystal, key)!);
      return {
        name: places.map(({ atom }) => atom.site.label).join(' – '),
        text: measure(places.map(({ position }) => position)).text,
      };
    });
  return (
    <section>
      <h3>Measure</h3>
      <p>
        Distances are in <Term id="angstrom">ångströms</Term>, from the middle of one atom to the
        middle of the other.
      </p>
      <Show when={rows().length > 0}>
        <dl class="facts" aria-label={count(rows().length, 'measurement')}>
          <For each={rows()}>
            {({ name, text }) => (
              <div>
                <dt>{name}</dt>
                <dd>{text}</dd>
              </div>
            )}
          </For>
        </dl>
      </Show>
      <div class="button-row">
        <Button onClick={() => app.setMode(app.mode() === 'measure' ? 'select' : 'measure')}>
          {app.mode() === 'measure' ? 'Stop measuring' : 'Click two atoms'}
        </Button>
        <Show when={rows().length > 0}>
          <Button onClick={() => void app.run('measure off')}>Remove all</Button>
        </Show>
      </div>
      <p class="faint">For an angle, select three atoms with Shift-click, and then:</p>
      <Button
        onClick={() => {
          const keys = props.object.view.selection.split(/\s*,\s*/);
          void app.run(`measure ${keys.join(' ')}`);
        }}
        disabled={props.object.view.selection.split(',').length !== 3}
      >
        Measure the angle
      </Button>
    </section>
  );
}
