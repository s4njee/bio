import { For, Show } from 'solid-js';
import { CHANCES, mainPacking } from '../crystal';
import { lampName } from '../engine/lamp';
import { neighbourhoodOf, STYLE_NAMES, stylesOf } from '../model/atoms';
import { elementName } from '../model/describe';
import type { ColorScheme, Drawing, Labels, ObjectView, Radii, Style } from '../model/types';
import { useApp } from '../state/app';
import { capital } from '../util/text';
import { SegmentedControl } from './primitives/SegmentedControl';
import { Toggle } from './primitives/Toggle';

export const elementsOf = (sites: readonly { readonly element: string }[]): string[] => [
  ...new Set(sites.map(({ element }) => element)),
];

/** A drop-down whose choices are commands. */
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

export function Slider(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  text?: string;
  onInput: (value: number) => void;
}) {
  return (
    <label class="slider">
      <span>{props.label}</span>
      <input
        type="range"
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        aria-valuetext={props.text}
        onInput={(event) => props.onInput(event.currentTarget.valueAsNumber)}
      />
      <span class="number">{props.text ?? String(props.value)}</span>
    </label>
  );
}

/** Everything about how a structure is drawn, in one menu. */
export function DrawingOptions() {
  const app = useApp();
  const run = (text: string, merge?: string) => void app.run(text, merge ? { merge } : {});
  const on = (value: boolean) => (value ? 'on' : 'off');
  return (
    <Show when={app.active()}>
      {(object) => {
        const view = (): ObjectView => object().view;
        const crystal = () => object().crystal;
        const elements = () => elementsOf(crystal().sites);
        const solids = () => {
          const hood = neighbourhoodOf(crystal(), view().limits);
          return elements().filter((element) =>
            crystal().sites.some(
              (site) => site.element === element && hood.ofSite(site).length >= 4,
            ),
          );
        };
        return (
          <div class="options">
            <SegmentedControl<Style>
              label="How atoms are drawn"
              options={stylesOf(object()).map((value) => ({ value, label: STYLE_NAMES[value] }))}
              value={view().style}
              onChange={(style) => run(`style ${style}`)}
            />
            <Show when={view().style === 'ellipsoids'}>
              <Choice<string>
                label="Atoms are inside"
                value={String(view().chance)}
                options={Object.keys(CHANCES).map((one) => [one, `${one} % of the time`] as const)}
                onChange={(chance) => run(`style ellipsoids ${chance}`)}
              />
            </Show>
            <Choice<Radii>
              label="Sizes"
              value={view().radii}
              options={[
                ['ionic', 'As ions, where charged'],
                ['atomic', 'As neutral atoms'],
                ['vdw', 'Van der Waals'],
              ]}
              onChange={(radii) => run(`radii ${radii}`)}
            />
            <Choice<ColorScheme>
              label="Colours"
              value={view().scheme}
              options={[
                ['element', 'By element'],
                ['site', 'By site'],
                ['neighbours', 'By number of neighbours'],
                ['charge', 'By charge'],
                ...(mainPacking(crystal()) ? ([['layer', 'By layer']] as const) : []),
              ]}
              onChange={(scheme) => run(`color by ${scheme}`)}
            />
            <Choice<Labels>
              label="Labels"
              value={view().labels}
              options={[
                ['off', 'None'],
                ['element', 'Element'],
                ['site', 'Site'],
                ['charge', 'Charge'],
                ['share', 'Share of the cell'],
              ]}
              onChange={(what) => run(`label ${what}`)}
            />
            <fieldset>
              <legend>Show</legend>
              <Toggle label="Bonds" on={view().bonds} onChange={(to) => run(`bonds ${on(to)}`)} />
              <Toggle label="Unit cell" on={view().cell} onChange={(to) => run(`cell ${on(to)}`)} />
              <Toggle
                label="Smallest cell"
                on={view().primitive}
                onChange={(to) => run(`primitive ${on(to)}`)}
              />
              <Toggle
                label="Atoms on all sides"
                on={view().boundary}
                onChange={(to) => run(`boundary ${on(to)}`)}
              />
              <Toggle
                label="Finish molecules and solids"
                on={view().complete}
                onChange={(to) => run(`complete ${on(to)}`)}
              />
              <Toggle
                label="Cut atoms at the cell"
                on={view().trim}
                onChange={(to) => run(`trim ${on(to)}`)}
              />
            </fieldset>
            <Show when={solids().length > 0}>
              <fieldset>
                <legend>Solids around</legend>
                <For each={solids()}>
                  {(element) => (
                    <Toggle
                      label={capital(elementName(element))}
                      on={view().polyhedra.includes(element)}
                      onChange={(to) => {
                        const next = view().polyhedra.filter((one) => one !== element);
                        if (to) next.push(element);
                        run(`polyhedra ${next.join(' ') || 'off'}`);
                      }}
                    />
                  )}
                </For>
              </fieldset>
            </Show>
            <fieldset>
              <legend>See through</legend>
              <For each={elements()}>
                {(element) => (
                  <Slider
                    label={capital(elementName(element))}
                    min={0}
                    max={1}
                    step={0.05}
                    value={1 - (view().opacity[element] ?? 1)}
                    text={`${Math.round(100 * (1 - (view().opacity[element] ?? 1)))} %`}
                    onInput={(by) =>
                      run(`transparency ${element} ${by}`, `transparency ${element}`)
                    }
                  />
                )}
              </For>
            </fieldset>
            <fieldset>
              <legend>Repeat the cell</legend>
              <For each={['a', 'b', 'c']}>
                {(axis, i) => (
                  <Slider
                    label={`Along ${axis}`}
                    min={1}
                    max={8}
                    step={1}
                    value={view().repeat[i()]!}
                    onInput={(n) =>
                      run(
                        `repeat ${view()
                          .repeat.map((m, j) => (j === i() ? n : m))
                          .join(' ')}`,
                        'repeat',
                      )
                    }
                  />
                )}
              </For>
            </fieldset>
            <fieldset>
              <legend>Picture</legend>
              <Toggle
                label="Perspective"
                on={app.model().drawing.perspective}
                onChange={(to) => run(`set perspective ${on(to)}`)}
              />
              <Toggle
                label="Outlines"
                on={app.model().drawing.outlines}
                onChange={(to) => run(`set outlines ${on(to)}`)}
              />
              <Toggle
                label="Shading in gaps"
                on={app.model().drawing.shadows}
                onChange={(to) => run(`set shadows ${on(to)}`)}
              />
              <Toggle
                label="Lamp"
                on={app.model().drawing.lamp}
                onChange={(to) => run(`set lamp ${on(to)}`)}
              />
              <Show when={app.model().drawing.lamp}>
                <Slider
                  label="Its light"
                  min={0}
                  max={1}
                  step={0.05}
                  value={app.model().drawing.daylight}
                  text={lampName(app.model().drawing.daylight)}
                  onInput={(daylight) => run(`set daylight ${daylight}`, 'daylight')}
                />
              </Show>
              <Toggle
                label="Close-up lens"
                on={app.model().drawing.lens}
                onChange={(to) => run(`set lens ${on(to)}`)}
              />
              <Slider
                label="Fade far atoms"
                min={0}
                max={1}
                step={0.05}
                value={app.model().drawing.fade}
                text={`${Math.round(100 * app.model().drawing.fade)} %`}
                onInput={(fade) => run(`set fade ${fade}`, 'fade')}
              />
              <Show when={!app.model().beside}>
                <Choice<Drawing['stereo']>
                  label="Two pictures, for 3D"
                  value={app.model().drawing.stereo}
                  options={[
                    ['off', 'Off'],
                    ['crossed', 'With crossed eyes'],
                    ['parallel', 'With relaxed eyes or a viewer'],
                  ]}
                  onChange={(stereo) => run(`set stereo ${stereo}`)}
                />
              </Show>
            </fieldset>
          </div>
        );
      }}
    </Show>
  );
}
