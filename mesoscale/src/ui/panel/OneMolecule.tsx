import { createMemo, Show } from 'solid-js';
import { moleculeText } from '../../molecules/molecule-texts';
import { molecule } from '../../molecules/molecules';
import type { SceneSpec } from '../../scenes';
import { driftIn } from '../../sim/water';
import { useApp } from '../../state/app';
import { dotOf } from '../../state/colors';
import { short, thousands } from '../../util/text';
import { countsIn } from '../counts';
import { Button } from '../primitives/Button';
import { LookFor } from './Intro';
import { Text } from './Term';

/** Heme shows single proteins, atom by atom. Above this mass, in kilodaltons, that gets slow. */
const FOR_HEME = 700;
/** The width of a hair, in nanometres. */
const HAIR = 80_000;

export function OneMolecule(props: { scene: SceneSpec }) {
  const app = useApp();
  return (
    <Show
      when={app.chosen()}
      fallback={
        <div class="card-stack">
          <section>
            <h2>What is this?</h2>
            <p>Click a molecule in the picture, or pick a kind.</p>
          </section>
          <LookFor scene={props.scene} />
        </div>
      }
    >
      {(chosen) => <Card id={chosen().molecule} isOne={chosen().hit !== null} />}
    </Show>
  );
}

function Card(props: { id: string; isOne: boolean }) {
  const app = useApp();
  const one = () => molecule(props.id);
  const words = () => moleculeText(props.id);
  const group = createMemo(() => app.stage()?.groups.find(({ molecule: id }) => id === props.id));
  const facts = createMemo(() => app.stage()?.facts[group()?.shape ?? '']);
  const count = createMemo(() => {
    const stage = app.stage();
    return stage ? countsIn(stage, app.settings().crowding).get(props.id) : undefined;
  });
  const mass = () => one().mass ?? facts()?.mass;
  const entry = () => facts()?.entry ?? /PDB (\w{4})/.exec(words().shape)?.[1];
  const swims = () => count()?.swims ?? false;
  const wide = () => (facts() ? 2 * facts()!.drift : 0);
  const isOnly = () => app.settings().focus === props.id;
  /** To cross a micrometre, about the width of a bacterium, in milliseconds. */
  const crossing = () => (facts() ? 1000 / (6 * driftIn(facts()!.drift)) / 1000 : 0);
  return (
    <div class="card-stack">
      <section>
        <h2 class="with-dot">
          <span class="dot" style={{ '--color': dotOf(one(), app.settings()) }} />
          {one().name}
        </h2>
        <p class="faint">{one().kind}</p>
        <p>
          <Text text={words().text} />
        </p>
        <Show when={props.isOne && swims()}>
          <p>
            {app.running()
              ? 'The bright trail shows where the one you clicked has been.'
              : 'Let time run, and a bright trail shows where the one you clicked goes.'}
          </p>
        </Show>
        <div class="button-row">
          <Button
            onClick={() =>
              app.change(
                { focus: isOnly() ? null : props.id },
                isOnly() ? 'show all kinds' : `pick out ${one().name}`,
              )
            }
          >
            {isOnly() ? 'Show all kinds' : 'Pick out all of them'}
          </Button>
          <Show when={props.isOne}>
            <Button onClick={() => app.chosen()?.hit && app.approach(app.chosen()!.hit!)}>
              Go closer
            </Button>
          </Show>
        </div>
      </section>
      <section>
        <h3>In numbers</h3>
        <dl class="facts">
          <Show when={count() && !count()!.isPart}>
            <div>
              <dt>In this picture</dt>
              <dd class="number">{thousands(count()!.number)}</dd>
            </div>
          </Show>
          <Show when={wide() > 0 && swims()}>
            <div>
              <dt>About how wide</dt>
              <dd class="number">{wide().toFixed(wide() < 10 ? 1 : 0)} nm</dd>
            </div>
            <div>
              <dt>Side by side across a hair</dt>
              <dd class="number">{thousands(Math.round(HAIR / wide() / 100) * 100)}</dd>
            </div>
          </Show>
          <Show when={mass()}>
            <div>
              <dt>Mass</dt>
              <dd class="number">
                {mass()! >= 1000
                  ? `${short(mass()! / 1000)} million Da`
                  : `${thousands(mass()! * 1000)} Da`}
              </dd>
            </div>
          </Show>
          <Show when={swims() && facts()}>
            <div>
              <dt>To cross a bacterium, in water</dt>
              <dd class="number">about {short(crossing())} ms</dd>
            </div>
          </Show>
        </dl>
        <p class="faint">1 dalton (Da) is about the mass of a hydrogen atom.</p>
      </section>
      <section>
        <h3>How we know</h3>
        <p>Shape: {words().shape.replace(/\.$/, '')}.</p>
        <Show when={words().number}>
          <p>Number: {words().number}</p>
        </Show>
        <Show when={entry()}>
          {(id) => (
            <ul class="plain-list">
              <Show when={(facts()?.mass ?? Infinity) < FOR_HEME}>
                <li>
                  <a
                    href={`https://heme-3mu.pages.dev/#/${id().toLowerCase()}`}
                    target="_blank"
                    rel="noopener"
                  >
                    See its atoms in Heme
                  </a>
                </li>
              </Show>
              <li>
                <a href={`https://www.rcsb.org/structure/${id()}`} target="_blank" rel="noopener">
                  {id()} in the Protein Data Bank
                </a>
              </li>
            </ul>
          )}
        </Show>
      </section>
    </div>
  );
}
