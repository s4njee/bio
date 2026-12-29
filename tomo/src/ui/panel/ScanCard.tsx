import { For, Show } from 'solid-js';
import { useApp } from '../../state/app';
import { Button } from '../primitives/Button';
import { Toggle } from '../primitives/Toggle';
import { Brightness } from './Brightness';
import { Text } from './Term';

export function ScanCard() {
  const app = useApp();
  return (
    <div class="card-stack">
      <section>
        <h2>The scan behind it</h2>
        <p>
          <Show
            when={app.subject().kind === 'ct'}
            fallback={
              <Show
                when={app.look().scan !== 'heart'}
                fallback={
                  <Text text="The scanner made [[cine|films]] of single slices, each through the whole beat. What you see at a cut is such a film, untouched. All shapes on this page were made from them, so a cut is only possible where a slice was taken: at 12 places across, 7 lengthwise and 10 from the side." />
                }
              >
                <Text text="An [[mri|MRI]] gives nothing but grey points, [[voxel|voxels]]. Each says how strongly the water and fat at that spot answered to radio waves in a magnet. All shapes on this page were made from them." />
              </Show>
            }
          >
            <Text text="A [[ct|CT]] gives nothing but grey points, [[voxel|voxels]], each saying how much that spot stops [[x-ray|X-rays]]. All shapes on this page were made from them." />
          </Show>
        </p>
        <Show
          when={app.look().cut}
          fallback={
            <Button primary onClick={() => app.setCut('top')}>
              Cut {app.look().scan === 'torso' ? 'her' : app.subject().people ? 'both' : 'it'} and
              see the scan
            </Button>
          }
        >
          <Toggle
            label="Colour the parts on the slice"
            on={app.look().isTinted}
            onChange={(on) => app.change({ isTinted: on })}
          />
        </Show>
      </section>
      <section>
        <h3>Which shades to show</h3>
        <div class="ideas">
          <For each={app.subject().windows}>
            {(one) => (
              <button
                type="button"
                class="idea"
                aria-pressed={app.look().window === one.value ? 'true' : 'false'}
                onClick={() => {
                  app.setShadow(false);
                  if (!app.now().cut) app.setCut('top');
                  app.change({ window: one.value });
                }}
              >
                <strong>{one.label}</strong>
                <span>{one.text}</span>
              </button>
            )}
          </For>
        </div>
        <Show
          when={app.subject().kind === 'ct'}
          fallback={
            <p class="faint">
              An MRI has no fixed scale, as a CT has.{' '}
              {app.subject().yardstick ? `Here ${app.subject().yardstick} counts as 100.` : ''}
            </p>
          }
        >
          <Brightness />
        </Show>
      </section>
      <Show when={app.subject().kind === 'ct'}>
        <Shadow />
      </Show>
      <Show when={app.subject().spotsAt}>
        <Directions />
      </Show>
    </div>
  );
}

function Directions() {
  const app = useApp();
  return (
    <section>
      <h3>How the directions were measured</h3>
      <p>
        <Text text="This person was scanned twice over: once for the grey picture, and once for [[diffusion|how water moves]]. Water slips along a nerve fibre more easily than across it. The scanner tried 90 directions at each of three strengths, and all of it five times, because a single picture is very noisy." />
      </p>
      <p>
        From that a computer worked out in which directions the fibres run in each spot. The spots
        are 1.5 mm wide.
      </p>
      <Button onClick={() => app.showSpots(app.look().spots ? null : 'one')}>
        {app.look().spots ? 'Back to the fibres' : 'See what each spot says'}
      </Button>
    </section>
  );
}

function Shadow() {
  const app = useApp();
  return (
    <section>
      <h3>As a plain X-ray picture</h3>
      <p>
        Add up everything that lies one behind the other, and you get about what an ordinary X-ray
        picture shows. All depth is lost, so ribs, heart and spine cover each other. That is why
        people came up with slices.
      </p>
      <Button
        onClick={() => {
          if (app.isShadow()) return app.setShadow(false);
          const { cut } = app.now();
          if (!cut || cut === 'top') app.setCut('front');
          app.setShadow(true);
        }}
      >
        {app.isShadow() ? 'Back to the slice' : 'Add up all slices'}
      </Button>
    </section>
  );
}
