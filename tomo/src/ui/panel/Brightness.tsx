import { For, Show } from 'solid-js';
import { WINDOWS } from '../../body/scan';
import { useApp } from '../../state/app';
import { Text } from './Term';

const [LOW, HIGH] = [-1000, 1500];
/** More room for the middle, where nearly everything soft lies. */
const place = (hu: number) => {
  const x = Math.max(LOW, Math.min(HIGH, hu));
  if (x < -200) return ((x - LOW) / 800) * 22;
  if (x < 200) return 22 + ((x + 200) / 400) * 50;
  return 72 + ((x - 200) / 1300) * 28;
};
const KNOWN = [
  [-1000, 'Air'],
  [-100, 'Fat'],
  [0, 'Water'],
  [55, 'Organs'],
  [1000, 'Hard bone'],
] as const;

/** From air to bone, with the shades that the slices show now and a mark for one part. */
export function Brightness(props: { at?: number }) {
  const app = useApp();
  const range = () => WINDOWS.find(({ value }) => value === app.look().window) ?? WINDOWS[0]!;
  return (
    <figure class="brightness">
      <div class="brightness-bar">
        <span
          class="brightness-range"
          style={{
            left: `${place(range().low)}%`,
            width: `${place(range().high) - place(range().low)}%`,
          }}
        />
        <Show when={props.at !== undefined}>
          <span class="brightness-mark" style={{ left: `${place(props.at!)}%` }} />
        </Show>
      </div>
      <ul class="brightness-names" aria-hidden="true">
        <For each={KNOWN}>
          {([hu, name], i) => (
            <li class={{ lower: i() % 2 === 1 }} style={{ left: `${place(hu)}%` }}>
              {name}
            </li>
          )}
        </For>
      </ul>
      <figcaption class="faint">
        <Text text="How much it stops X-rays, in [[hounsfield|Hounsfield units]], HU. The scale is stretched in the middle. The grey part is the [[window]] in which the slices are shown now." />
      </figcaption>
    </figure>
  );
}
