import { For, Show } from 'solid-js';
import { WAYS } from '../../body/ways';
import { useApp } from '../../state/app';

/** What the colours of the fibres mean, and a switch to the other way of colouring them. */
export function WayLegend() {
  const app = useApp();
  const isByWay = () => !app.look().hasFibres || !app.look().isByBundle;
  return (
    <div class="way-legend">
      <Show when={isByWay()} fallback={<span>One colour for each bundle</span>}>
        <ul aria-label="What the colours mean">
          <For each={WAYS}>
            {({ name, color }) => (
              <li>
                <span class="dot" style={{ '--color': color }} /> {name}
              </li>
            )}
          </For>
        </ul>
      </Show>
      <Show when={app.look().hasFibres}>
        <button
          type="button"
          class="link"
          onClick={() => app.change({ isByBundle: !app.now().isByBundle })}
        >
          {isByWay() ? 'Colour by bundle' : 'Colour by direction'}
        </button>
      </Show>
    </div>
  );
}
