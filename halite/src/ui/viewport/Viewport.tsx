import { createEffect, createMemo, For, onSettled, Show } from 'solid-js';
import { rotate, type Vec3 } from '../../engine';
import { neighbourhoodOf } from '../../model/atoms';
import { describeFormula, elementName } from '../../model/describe';
import { legendOf } from '../../model/legend';
import type { ClickMode } from '../../state/app';
import { useApp } from '../../state/app';
import { describePlace } from '../StatusBar';
import { Button, IconButton } from '../primitives/Button';
import { Walkthrough } from './Walkthrough';
import { toHex } from '../theme/element-colors';
import { ContextMenu } from './ContextMenu';

/** The 3D view with everything that lies over it. */
export function Viewport() {
  const app = useApp();
  let host!: HTMLDivElement;
  onSettled(() => {
    void app.start(host);
  });

  const legend = createMemo(() => {
    const object = app.active();
    return object ? legendOf(object) : [];
  });
  const beside = createMemo(() => {
    const { objects, beside: name } = app.model();
    return objects.find((one) => one.name === name) ?? null;
  });
  const isStereo = () => !beside() && !!app.active() && app.model().drawing.stereo !== 'off';
  const failure = createMemo(() => {
    const status = app.status();
    return status.kind === 'failed' || status.kind === 'lost' ? status : null;
  });

  return (
    <div class="viewport">
      <div
        ref={host}
        class="viewport-host"
        tabindex={0}
        role="application"
        aria-label={`Crystal of ${app.active()?.crystal.name ?? 'nothing yet'} in 3D. Arrow keys turn it, plus and minus zoom.`}
      />
      <Show when={!failure()}>
        <Show when={beside()}>
          {(other) => (
            <p class="pane-names">
              <span>{app.active()?.crystal.name}</span>
              <span>{other().crystal.name}</span>
            </p>
          )}
        </Show>
        <ul class="legend" aria-label="What the colours mean">
          <For each={legend()} keyed={({ name }) => name}>
            {(one) => (
              <li>
                <Show
                  when={one().key}
                  fallback={
                    <>
                      <span class="dot" style={{ '--color': toHex(one().color) }} />
                      {one().name}
                    </>
                  }
                >
                  <button
                    type="button"
                    title={`Select ${one().name}`}
                    onClick={() => void app.run(`select ${one().key}`)}
                  >
                    <span class="dot" style={{ '--color': toHex(one().color) }} />
                    {one().name}
                  </button>
                </Show>
              </li>
            )}
          </For>
        </ul>
        <div class="view-buttons" role="group" aria-label="Where to look from">
          <For each={['a', 'b', 'c']}>
            {(axis) => (
              <button
                type="button"
                class={['letter-button', `axis-${axis}`]}
                aria-label={`Look along ${axis}`}
                data-tooltip={`Look along ${axis}`}
                onClick={() => void app.run(`look ${axis}`)}
              >
                {axis}
              </button>
            )}
          </For>
          <IconButton
            icon="fit"
            label="Show everything again"
            onClick={() => void app.run('fit')}
          />
          <IconButton
            icon={app.rocking() ? 'pause' : 'play'}
            label={app.rocking() ? 'Stop rocking' : 'Rock to and fro'}
            pressed={app.rocking()}
            onClick={() => void app.run(`rock ${app.rocking() ? 'off' : 'on'}`)}
          />
        </div>
        <Axes />
        <Show when={app.mode() === 'select'} fallback={<ModeBar />}>
          <Show when={isStereo()} fallback={<Grow />}>
            <StereoHint />
          </Show>
        </Show>
        <Pointed />
        <ContextMenu />
        <Walkthrough />
      </Show>
      <div role="status">
        <Show when={app.busy()}>
          <p class="progress">
            <span class="spinner" />
            {app.status().kind === 'starting'
              ? 'Starting the 3D view…'
              : app.pending().activity || 'Working…'}
          </p>
        </Show>
      </div>
      <Show when={failure()}>
        {(status) => (
          <section class="notice" role="alert">
            <h2>
              {status().kind === 'lost' ? 'The 3D view stopped' : 'The 3D view can’t start here'}
            </h2>
            <p>
              {(() => {
                const now = status();
                return now.kind === 'failed'
                  ? now.message
                  : 'The graphics card was needed elsewhere, or its driver restarted. Nothing you made is lost.';
              })()}
            </p>
            <Button primary onClick={() => app.restart()}>
              Start it again
            </Button>
            <p>
              Everything besides the 3D picture still works: the explanations, neighbours and X-ray
              patterns.
            </p>
          </section>
        )}
      </Show>
    </div>
  );
}

/** Which way a, b and c point. */
function Axes() {
  const app = useApp();
  const ends = createMemo(() => {
    const object = app.active();
    if (!object) return [];
    const { rotation } = app.view();
    return object.crystal.cell.vectors
      .map((v, i) => {
        const long = Math.hypot(...v);
        const [x, y, z] = rotate(rotation, v.map((n) => n / long) as unknown as Vec3);
        return { name: 'abc'.charAt(i), x: 26 * x, y: -26 * y, z };
      })
      .sort((p, q) => p.z - q.z);
  });
  return (
    <svg class="axes" viewBox="-36 -36 72 72" aria-hidden="true">
      <For each={ends()} keyed={({ name }) => name}>
        {(end) => (
          <g class={`axis-${end().name}`}>
            <line x1="0" y1="0" x2={end().x} y2={end().y} stroke="currentColor" />
            <text x={end().x * 1.36} y={end().y * 1.36} fill="currentColor">
              {end().name}
            </text>
          </g>
        )}
      </For>
    </svg>
  );
}

/** How to see depth in two pictures. */
function StereoHint() {
  const app = useApp();
  return (
    <p class="stereo-hint">
      {app.model().drawing.stereo === 'crossed'
        ? 'Cross your eyes until a third picture appears in the middle, and look at that one. Not everyone can.'
        : 'Look through the screen, as if at something far away, until a third picture appears in the middle. Not everyone can.'}{' '}
      <button type="button" class="link" onClick={() => void app.run('set stereo off')}>
        Back to one picture
      </button>
    </p>
  );
}

/** From one cell to many. */
function Grow() {
  const app = useApp();
  const repeat = () => app.active()?.view.repeat ?? [1, 1, 1];
  const isEven = () => repeat()[0] === repeat()[1] && repeat()[1] === repeat()[2];
  const cells = () => repeat().reduce((all, n) => all * n, 1);
  const most = () => {
    const atoms = app.active()?.crystal.atoms.length ?? 1;
    return Math.min(6, Math.max(2, Math.floor(Math.cbrt(20_000 / atoms))));
  };
  return (
    <Show
      when={
        app.active() &&
        app.active()!.source.kind !== 'stack' &&
        !app.active()!.view.grain &&
        !app.active()!.view.reciprocal
      }
      fallback={
        <Show when={app.active()?.view.grain ?? app.active()?.view.reciprocal}>
          <div class="view-bar">
            <Button
              onClick={() =>
                void app.run(app.active()?.view.reciprocal ? 'reciprocal off' : 'grain off')
              }
            >
              Back to the atoms
            </Button>
          </div>
        </Show>
      }
    >
      <label class="view-bar">
        <span>Grow</span>
        <input
          type="range"
          min={1}
          max={most()}
          step={1}
          value={Math.max(...repeat())}
          aria-valuetext={cells() === 1 ? 'one cell' : `${cells()} cells`}
          onInput={(event) => {
            const n = event.currentTarget.valueAsNumber;
            void app.run(`repeat ${n} ${n} ${n}`, { merge: 'repeat' });
          }}
        />
        <span class="number">
          {isEven() && cells() === 1 ? '1 cell' : `${repeat().join(' × ')} cells`}
        </span>
      </label>
    </Show>
  );
}

const MODES: Readonly<Record<Exclude<ClickMode, 'select'>, readonly string[]>> = {
  measure: ['Click an atom to measure from.', 'Click a second atom.'],
  plane: ['Click three atoms to get the plane through them.', 'Click two more.', 'Click one more.'],
};

function ModeBar() {
  const app = useApp();
  return (
    <div class="view-bar" role="status">
      <p>{MODES[app.mode() as 'measure' | 'plane']?.[app.picked().length]}</p>
      <button type="button" class="link" onClick={() => app.setMode('select')}>
        Done
      </button>
    </div>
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
      {(at) => {
        const site = () => at().place.atom.site;
        const near = () => {
          const { object, place } = at();
          const elements = new Map<string, number>();
          for (const { atom } of neighbourhoodOf(object.crystal, object.view.limits).of(
            place.atom,
          )) {
            elements.set(atom.site.element, (elements.get(atom.site.element) ?? 0) + 1);
          }
          return [...elements].map(([element, n]) => `${n} ${elementName(element)}`).join(', ');
        };
        return (
          <div class="pointed" role="tooltip" ref={(element) => (note = element)}>
            <strong>{describePlace(at().object, at().place)}</strong>
            <Show when={near()}>Nearest: {near()}</Show>
            <div>
              At{' '}
              {at()
                .place.fraction.map((x) => x.toFixed(3))
                .join(', ')}{' '}
              of the cell
            </div>
            <Show when={site().occupants.length > 1}>
              <div>
                Shared by{' '}
                {site()
                  .occupants.map(
                    ({ element, occupancy }) => `${element} ${Math.round(100 * occupancy)} %`,
                  )
                  .join(', ')}
              </div>
            </Show>
            <Show when={at().object.crystal.formula.length > 1 && site().occupancy < 0.99}>
              <div>
                There {Math.round(100 * site().occupancy)} % of the time in{' '}
                {describeFormula(at().object.crystal)}
              </div>
            </Show>
          </div>
        );
      }}
    </Show>
  );
}
