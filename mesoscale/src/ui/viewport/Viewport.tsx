import { createEffect, createMemo, For, onSettled, Show } from 'solid-js';
import { molecule } from '../../molecules/molecules';
import { type Film, sceneOf } from '../../scenes';
import { reducedMotion, SPEEDS, useApp } from '../../state/app';
import { isLight, scaleBar } from '../../state/pictures';
import { Button, IconButton } from '../primitives/Button';
import { SegmentedControl } from '../primitives/SegmentedControl';
import { Tags } from './Tags';

/** The picture with everything that lies over it. */
export function Viewport() {
  const app = useApp();
  let host!: HTMLDivElement;
  onSettled(() => {
    if (!reducedMotion()) app.run(true);
    void app.start(host);
  });
  const name = () => sceneOf(app.settings().scene ?? '')?.name ?? 'Nothing yet';
  const failure = createMemo(() => {
    const status = app.status();
    return status.kind === 'failed' || status.kind === 'lost' ? status : null;
  });
  const busy = () => ['waiting', 'starting', 'building'].includes(app.status().kind);
  return (
    <div class={['viewport', { 'viewport-light': isLight(app.settings()) }]}>
      <div
        ref={host}
        class="viewport-host"
        tabindex={0}
        role="application"
        aria-label={`${name()} in 3D. Arrow keys turn it, plus and minus zoom, space lets time run.`}
      />
      <Show when={!failure()}>
        <div class="view-buttons" role="group" aria-label="View">
          <Show when={sceneOf(app.settings().scene ?? '')?.film}>
            <IconButton
              icon="tag"
              label={app.tagged() ? 'Hide the names' : 'Show the names'}
              pressed={app.tagged()}
              onClick={() => app.setTagged(!app.tagged())}
            />
          </Show>
          <IconButton icon="fit" label="Back to the first view" onClick={() => app.resetView()} />
        </div>
        <Show when={app.stage()}>
          <ScaleBar />
          <TimeBar />
          <Show when={sceneOf(app.settings().scene ?? '')?.film}>
            {(film) => (
              <>
                <Show when={app.tagged()}>
                  <Tags film={film()} />
                </Show>
                <FilmBar film={film()} />
              </>
            )}
          </Show>
        </Show>
        <Pointed />
      </Show>
      <div role="status">
        <Show when={busy() && app.settings().scene}>
          <p class="progress">
            <span class="spinner" />
            {app.status().kind === 'building' ? 'Filling it with molecules…' : 'Starting…'}
          </p>
        </Show>
      </div>
      <Show when={failure()}>
        {(status) => (
          <section class="notice" role="alert">
            <h2>
              {status().kind === 'lost' ? 'The picture stopped' : 'The picture can’t start here'}
            </h2>
            <p>
              {(() => {
                const now = status();
                return now.kind === 'failed'
                  ? now.message
                  : 'The graphics card was needed elsewhere, or its driver restarted.';
              })()}
            </p>
            <Button primary onClick={() => app.restart()}>
              Start it again
            </Button>
            <p>
              Mesoscale draws with WebGPU. Up-to-date versions of Chrome, Edge, Safari and Firefox
              have it on most computers and phones. The explanations work without it.
            </p>
          </section>
        )}
      </Show>
    </div>
  );
}

/** True for the middle of the picture. */
function ScaleBar() {
  const app = useApp();
  const bar = createMemo(() => scaleBar(app.view().height, app.engine()?.height ?? 700));
  return (
    <p class="scale-bar" aria-label={`Scale: this bar is ${bar().nm} nanometres long`}>
      <span>{bar().nm} nm</span>
      <span class="scale-line" style={{ width: `${bar().px}px` }} />
    </p>
  );
}

/** Lets time run, and says how much slower than in life. */
function TimeBar() {
  const app = useApp();
  const pace = () => {
    const wanted = Number(app.speed());
    // On a slow computer less gets done in a second than was asked for.
    const real = app.pace();
    return real > 0 && real < 0.8 * wanted ? Math.max(1, Math.round(real)) : wanted;
  };
  const slower = () => {
    const times = 1000 / pace();
    return `${times >= 20 ? Math.round(times) : times.toFixed(0)} million times slower than in life`;
  };
  return (
    <div class="view-bar time-bar">
      <IconButton
        icon={app.running() ? 'pause' : 'play'}
        label={app.running() ? 'Stop time' : 'Let time run'}
        tooltip="start"
        onClick={() => app.run(!app.running())}
      />
      <span class="wide-only">
        <SegmentedControl
          label="Speed"
          options={SPEEDS}
          value={app.speed()}
          onChange={(value) => app.setSpeed(value)}
        />
      </span>
      <p>
        {!app.running()
          ? 'Time stands still'
          : sceneOf(app.settings().scene ?? '')?.film
            ? 'Drifting has its own clock'
            : slower()}
      </p>
    </div>
  );
}

/** The steps of an animation: which one it is at, and a way to go to each. */
function FilmBar(props: { film: Film }) {
  const app = useApp();
  const now = createMemo(() => props.film.steps.findLastIndex(([from]) => app.phase() >= from));
  const step = () => props.film.steps[Math.max(0, now())]!;
  return (
    <section class="film-bar" aria-label="Steps of the animation">
      <Show when={props.film.steps.length > 1}>
        <ol>
          <For each={props.film.steps}>
            {([from, title], i) => (
              <li>
                <button
                  type="button"
                  class={['film-step', { 'film-step-now': i() === now() }]}
                  aria-label={`Step ${i() + 1}: ${title}`}
                  aria-current={i() === now() ? 'step' : undefined}
                  title={title}
                  onClick={() => app.showMoment(from + 0.002)}
                >
                  {i() + 1}
                </button>
              </li>
            )}
          </For>
        </ol>
      </Show>
      <p>
        <strong>{step()[1]}</strong> {step()[2]}
      </p>
    </section>
  );
}

/** What the pointer is over. */
function Pointed() {
  const app = useApp();
  let note: HTMLDivElement | undefined;
  createEffect(app.pointed, (at) => {
    if (!at || !note) return;
    const { width, height } = note.getBoundingClientRect();
    note.style.left = `${Math.min(at.x + 14, window.innerWidth - width - 8)}px`;
    note.style.top = `${at.y + 18 + height > window.innerHeight ? at.y - height - 10 : at.y + 18}px`;
  });
  return (
    <Show when={app.pointed()}>
      {(at) => (
        <div class="pointed" role="tooltip" ref={(element) => (note = element)}>
          <strong>{molecule(at().molecule).name}</strong>
          {molecule(at().molecule).kind}
        </div>
      )}
    </Show>
  );
}
