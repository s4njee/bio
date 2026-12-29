import { createMemo, For, Show } from 'solid-js';
import { molecule } from '../../molecules/molecules';
import { MOST } from '../../scenes/build';
import type { SceneSpec } from '../../scenes';
import { driftIn, toMicrons } from '../../sim/water';
import { useApp } from '../../state/app';
import { duration, percent, short, withError } from '../../util/text';
import { Choice, Slider } from '../DrawingOptions';
import { Button } from '../primitives/Button';
import { ResultsPlot, SpreadPlot } from './Plots';
import { Term, Text } from './Term';

/** Thin the crowd out, and measure what that changes. */
export function Crowding(props: { scene: SceneSpec }) {
  const app = useApp();
  const usual = () => app.stage()?.usual ?? 0;
  const filled = () => usual() * app.settings().crowding;
  const swimmers = createMemo(() => [
    ...new Set(
      (app.stage()?.groups ?? [])
        .filter((group) => group.usual !== null)
        .map(({ molecule: id }) => id),
    ),
  ]);
  const facts = createMemo(() => app.stage()?.facts[app.watched() ?? '']);
  const alone = () => (facts() ? driftIn(facts()!.drift) : 0);
  const result = () => app.reading()?.result ?? null;
  const name = () => (app.watched() ? molecule(app.watched()!).name : '');
  const setCrowding = (crowding: number, merge = '') =>
    app.change({ crowding: Math.round(100 * crowding) / 100 }, 'crowding', merge);

  return (
    <div class="card-stack">
      <section>
        <h2>How full is it?</h2>
        <p>
          Large molecules fill <strong>{percent(filled())}</strong> of the space.{' '}
          {verdictOn(app.settings().crowding, props.scene.crowd)}
        </p>
        <Slider
          label="Crowd"
          high={MOST}
          value={app.settings().crowding}
          text={percent(filled())}
          onInput={(x) => setCrowding(x, 'crowding')}
        />
        <div class="chips">
          <For
            each={
              [
                ['Nearly empty', 0.1],
                ['Half', 0.5],
                [`As in ${props.scene.crowd}`, 1],
                ['Fuller', MOST],
              ] as const
            }
          >
            {([label, crowding]) => (
              <button
                type="button"
                class="chip"
                aria-pressed={
                  Math.abs(app.settings().crowding - crowding) < 0.005 ? 'true' : 'false'
                }
                onClick={() => setCrowding(crowding)}
              >
                {label}
              </button>
            )}
          </For>
        </div>
      </section>
      <section>
        <h3>What does that do to them?</h3>
        <p>
          All of one kind are watched while they jostle, to see how fast they{' '}
          <Term id="diffusion">spread</Term>.
        </p>
        <Show when={app.watched()}>
          <Choice
            label="Watch"
            value={app.watched()!}
            options={swimmers().map((id) => [id, molecule(id).name] as const)}
            onChange={(id) => app.watch(id)}
          />
        </Show>
        <Show
          when={app.running()}
          fallback={
            <Show when={!result()}>
              <Button primary onClick={() => app.run(true)}>
                Let time run
              </Button>
            </Show>
          }
        >
          <Show when={!result()}>
            <p role="status">
              Watching… {duration(app.reading()?.watched ?? 0)} so far. It takes about 70.
            </p>
          </Show>
        </Show>
        <Show when={result()}>
          {(found) => {
            const share = () => found().coefficient / alone();
            return (
              <>
                <p class="result">
                  {name()} spreads at <strong>{percent(share())}</strong> of the speed that it would
                  have alone in water. {onAlpha(found().alpha, found().alphaError)}
                </p>
                <dl class="facts">
                  <div>
                    <dt>
                      <Term id="coefficient">Speed of spreading, D</Term>
                    </dt>
                    <dd class="number">
                      {withError(
                        toMicrons(found().coefficient),
                        toMicrons(found().coefficientError),
                      )}{' '}
                      µm²/s
                    </dd>
                  </div>
                  <div>
                    <dt>Alone in water</dt>
                    <dd class="number">{short(toMicrons(alone()))} µm²/s</dd>
                  </div>
                  <div>
                    <dt>
                      <Term id="alpha">Exponent α</Term>
                    </dt>
                    <dd class="number">
                      {withError(found().alpha, Math.max(0.01, found().alphaError))}
                    </dd>
                  </div>
                  <div>
                    <dt>Watched</dt>
                    <dd class="number">
                      {app.reading()?.molecules} for {duration(app.reading()?.watched ?? 0)}
                    </dd>
                  </div>
                </dl>
              </>
            );
          }}
        </Show>
        <Show when={(app.reading()?.points.length ?? 0) > 2 && alone() > 0}>
          <SpreadPlot points={app.reading()!.points} alone={alone()} />
        </Show>
      </section>
      <Results />
      <section>
        <h3>What this leaves out</h3>
        <p>
          Here molecules only bump into each other. In a living cell they also stick to each other
          for moments, and drag the water along. That slows them more: a small protein spreads at
          about 100 µm²/s in water and at about 10 in a cell. Crowding alone explains only a part of
          that.
        </p>
        <details>
          <summary>How it is worked out</summary>
          <p>
            <Text text="Time goes in steps of half a [[nanosecond]]. In each, every molecule moves and turns by chance, as far as Stokes and Einstein say for a ball of its size in water at 37 °C. Where two then overlap, they bounce apart (Heyes and Melrose 1993)." />
          </p>
          <p>
            For bumping, each molecule is a ball with its true volume. Shorter steps would make the
            speeds in a full crowd about 5 % lower. The errors given here only cover chance.
          </p>
          <p>
            <Text text="D comes from the longest time that is well enough known, and α from how the [[msd|mean squared distance]] grows from 16 ns on." />
          </p>
        </details>
      </section>
    </div>
  );
}

const verdictOn = (crowding: number, crowd: string): string =>
  crowding < 0.15
    ? 'That is like a test tube.'
    : crowding < 0.85
      ? `That is less than in ${crowd}.`
      : crowding <= 1.15
        ? `That is about as much as in ${crowd}.`
        : `That is more than in ${crowd}.`;

function onAlpha(alpha: number, error: number): string {
  if (alpha + 2 * error < 0.97) {
    return 'The farther they try to go, the more the crowd or a wall holds them back: α is below 1.';
  }
  return 'They spread evenly, only slower: α is about 1.';
}

/** What was measured so far, side by side. */
function Results() {
  const app = useApp();
  const mine = createMemo(() =>
    app
      .results()
      .filter(({ molecule: id }) => id === app.watched())
      .sort((p, q) => p.filled - q.filled),
  );
  const alone = () => {
    const facts = app.stage()?.facts[app.watched() ?? ''];
    return facts ? driftIn(facts.drift) : 1;
  };
  return (
    <Show when={mine().length > 0 && app.watched()}>
      <section>
        <h3>What you have measured</h3>
        <Show
          when={mine().length > 1}
          fallback={<p>Change the crowd and wait a little, and the next point is added here.</p>}
        >
          <ResultsPlot
            results={mine().map(({ filled, coefficient, error }) => ({
              filled,
              share: coefficient / alone(),
              error: error / alone(),
            }))}
          />
        </Show>
        <div class="table-scroll">
          <table class="table">
            <thead>
              <tr>
                <th>Filled</th>
                <th class="number">D in µm²/s</th>
                <th class="number">Of the speed in water</th>
              </tr>
            </thead>
            <tbody>
              <For each={mine()} keyed={({ filled }) => filled}>
                {(one) => (
                  <tr>
                    <th>{percent(one().filled)}</th>
                    <td class="number">
                      {withError(toMicrons(one().coefficient), toMicrons(one().error))}
                    </td>
                    <td class="number">{percent(one().coefficient / alone())}</td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </div>
      </section>
    </Show>
  );
}
