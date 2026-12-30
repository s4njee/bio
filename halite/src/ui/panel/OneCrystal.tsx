import { createMemo, For, Show } from 'solid-js';
import { formatIndices } from '../../crystal';
import { litSpots } from '../../model/reciprocal';
import type { CrystalObject } from '../../model/types';
import { useApp } from '../../state/app';
import { count } from '../../util/text';
import { Slider } from '../DrawingOptions';
import { Button } from '../primitives/Button';
import { Toggle } from '../primitives/Toggle';
import { Text } from './Term';

/** What a single crystal does with X-rays: the reciprocal lattice, and Ewald's sphere. */
export function OneCrystal(props: { object: CrystalObject }) {
  const app = useApp();
  const now = () => props.object.view.reciprocal;
  const lit = createMemo(() => {
    const view = now();
    return view?.sphere ? litSpots(props.object.crystal, view) : [];
  });
  return (
    <section>
      <h3>One crystal in place of a powder</h3>
      <p>
        <Text text="A single crystal gives spots and not rings. Draw one point for each set of planes: in the direction that the planes face, and farther out the closer they are together. These points make a lattice too, the [[reciprocal-lattice|reciprocal lattice]]." />
      </p>
      <Show
        when={now()}
        fallback={<Button onClick={() => void app.run('reciprocal on')}>Show the points</Button>}
      >
        {(view) => (
          <>
            <p>
              The larger a point, the more strongly its planes scatter. Small grey ones are planes
              whose waves cancel.
            </p>
            <div class="button-row">
              <For each={['a', 'b', 'c'] as const}>
                {(axis) => (
                  <Button onClick={() => void app.run(`reciprocal layer ${axis}`)}>
                    {`Layer along ${axis}`}
                  </Button>
                )}
              </For>
              <Button onClick={() => void app.run('reciprocal on')}>All points</Button>
            </div>
            <Show when={view().zone}>
              <p>
                This flat layer is what a photograph of the crystal shows when the rays come
                straight at you. Its symmetry is that of the crystal.
              </p>
            </Show>
            <Toggle
              label="Which of them scatter now?"
              on={view().sphere}
              onChange={(on) => void app.run(`reciprocal sphere ${on ? 'on' : 'off'}`)}
            />
            <Show when={view().sphere}>
              <p>
                <Text text="The rays come from the left and hit the crystal, the small box. Planes scatter only if their point is on [[ewald-sphere|Ewald’s sphere]]. Turn the crystal, and points pass through it one after the other." />
              </p>
              <Slider
                label="Turn the crystal"
                min={0}
                max={180}
                step={0.5}
                value={view().turn}
                text={`${view().turn}°`}
                onInput={(turn) =>
                  void app.run(`reciprocal turn ${turn}`, { merge: 'reciprocal-turn' })
                }
              />
              <p role="status">
                {lit().length === 0
                  ? 'No point is on the sphere now, so there is no spot.'
                  : `${count(lit().length, 'spot')}: ${lit()
                      .slice(0, 6)
                      .map(({ hkl, angle }) => `${formatIndices(hkl)} at ${angle.toFixed(1)}°`)
                      .join(', ')}${lit().length > 6 ? ' and more' : ''}.`}
              </p>
              <p class="faint">
                In a powder, some grains are turned in every way, so each point meets the sphere in
                some of them. That is where the peaks above come from. Points and sphere are only
                drawn as far out as there is room for.
              </p>
            </Show>
          </>
        )}
      </Show>
    </section>
  );
}
