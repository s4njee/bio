import { For, Show } from 'solid-js';
import { useApp } from '../state/app';
import { lightName, STYLES } from '../state/record';
import { percent } from '../util/text';
import { SegmentedControl } from './primitives/SegmentedControl';
import { Toggle } from './primitives/Toggle';

/** How it is drawn, and what is left out in front. */
export function DrawingOptions() {
  const app = useApp();
  return (
    <div class="options">
      <fieldset class="menu-styles">
        <legend>Style</legend>
        <SegmentedControl
          label="Style"
          options={STYLES}
          value={app.settings().style}
          onChange={(style) => app.change({ style }, 'style')}
        />
      </fieldset>
      <fieldset>
        <legend>See inside</legend>
        <Slider
          label="Crowd in front"
          value={1 - app.settings().clear}
          onInput={(x) => app.change({ clear: 1 - x }, 'crowd in front', 'clear')}
        />
        <p class="faint">
          How much of what swims between you and the far side is shown. The rest is there, but not
          drawn.
        </p>
        <Slider
          label="Everything"
          low={0.02}
          value={app.settings().cut}
          onInput={(cut) => app.change({ cut }, 'cut through everything', 'cut')}
        />
        <p class="faint">Cuts through the whole scene, from the front to the back.</p>
      </fieldset>
      <fieldset>
        <legend>Drawing</legend>
        <Toggle
          label="Outlines"
          on={app.settings().outlines}
          onChange={(outlines) => app.change({ outlines }, 'outlines')}
        />
        <Toggle
          label="Shadows in corners"
          on={app.settings().shadows}
          onChange={(shadows) => app.change({ shadows }, 'shadows')}
        />
      </fieldset>
      <fieldset>
        <legend>Light and lens</legend>
        <Toggle
          label="Lamp"
          on={app.settings().lamp}
          onChange={(lamp) => app.change({ lamp }, 'lamp')}
        />
        <Show when={app.settings().lamp}>
          <div class="named-slider">
            <Slider
              label="Light"
              value={app.settings().daylight}
              text={lightName(app.settings().daylight)}
              onInput={(daylight) => app.change({ daylight }, 'light of the lamp', 'daylight')}
            />
          </div>
        </Show>
        <p class="faint">Light from the upper left, with shadows.</p>
        <Toggle
          label="Close-up lens"
          on={app.settings().lens}
          onChange={(lens) => app.change({ lens }, 'close-up lens')}
        />
        <p class="faint">
          Blurs what is nearer or farther than the middle. Click a molecule to make it sharp.
        </p>
      </fieldset>
    </div>
  );
}

export function Slider(props: {
  label: string;
  value: number;
  low?: number;
  high?: number;
  /** Instead of the percentage. */
  text?: string;
  onInput: (value: number) => void;
}) {
  return (
    <label class="slider">
      <span>{props.label}</span>
      <input
        type="range"
        min={props.low ?? 0}
        max={props.high ?? 1}
        step={0.01}
        value={props.value}
        aria-valuetext={props.text ?? percent(props.value)}
        onInput={(event) => props.onInput(event.currentTarget.valueAsNumber)}
      />
      <span class="number">{props.text ?? percent(props.value)}</span>
    </label>
  );
}

/** A label with a list to choose from. */
export function Choice<T extends string>(props: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
}) {
  return (
    <label class="choice">
      <span>{props.label}</span>
      <select
        value={props.value}
        onChange={(event) => props.onChange(event.currentTarget.value as T)}
      >
        <For each={props.options}>
          {([value, name]) => (
            <option value={value} selected={value === props.value}>
              {name}
            </option>
          )}
        </For>
      </select>
    </label>
  );
}
