import { createMemo, createSignal, For, Show } from 'solid-js';
import type { Point } from '../../sim/spread';
import { duration, percent, short } from '../../util/text';

const W = 340;
const H = 210;
const LEFT = 42;
const RIGHT = 12;
const TOP = 12;
const BOTTOM = 34;

/** From a value to a place on the paper, evenly or by powers of ten. */
const scale = (low: number, high: number, from: number, to: number, log: boolean) => {
  const f = log ? Math.log10 : (x: number) => x;
  const [a, b] = [f(low), f(high)];
  return (x: number) => from + ((f(x) - a) / (b - a || 1)) * (to - from);
};

const powers = (low: number, high: number): number[] => {
  const out: number[] = [];
  for (let k = Math.ceil(Math.log10(low) - 1e-9); k <= Math.log10(high) + 1e-9; k++)
    out.push(10 ** k);
  return out;
};

/** How far they got after how long, next to what water alone would allow. */
export function SpreadPlot(props: { points: readonly Point[]; alone: number }) {
  const [over, setOver] = createSignal<number | null>(null);
  const range = createMemo(() => {
    const times = props.points.map(({ time }) => time);
    const [first, last] = [times[0]! * 0.7, times.at(-1)! * 1.6];
    const values = props.points.map(({ msd }) => msd);
    return {
      first,
      last,
      low: Math.min(...values, 6 * props.alone * first) * 0.8,
      high: Math.max(...values, 6 * props.alone * last) * 1.1,
    };
  });
  const x = createMemo(() => scale(range().first, range().last, LEFT, W - RIGHT, true));
  const y = createMemo(() => scale(range().low, range().high, H - BOTTOM, TOP, true));
  const shown = () => (over() === null ? undefined : props.points[over()!]);
  return (
    <figure class="plot">
      <ul class="plot-legend">
        <li>
          <span class="plot-dot" /> Measured here
        </li>
        <li>
          <span class="plot-key plot-key-water" /> Alone in water
        </li>
      </ul>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Mean squared distance against time, both by powers of ten"
        onPointerLeave={() => setOver(null)}
        onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          const at = ((event.clientX - box.left) / box.width) * W;
          let nearest = 0;
          props.points.forEach(({ time }, i) => {
            const far = Math.abs(x()(time) - at);
            if (far < Math.abs(x()(props.points[nearest]!.time) - at)) nearest = i;
          });
          setOver(nearest);
        }}
      >
        <For each={powers(range().low, range().high)}>
          {(value) => (
            <>
              <line class="plot-grid" x1={LEFT} x2={W - RIGHT} y1={y()(value)} y2={y()(value)} />
              <text class="plot-tick" x={LEFT - 6} y={y()(value) + 4} text-anchor="end">
                {value >= 1000 ? `${value / 1000}k` : value}
              </text>
            </>
          )}
        </For>
        <For each={powers(range().first, range().last)}>
          {(value) => (
            <text class="plot-tick" x={x()(value)} y={H - BOTTOM + 15} text-anchor="middle">
              {value}
            </text>
          )}
        </For>
        <line class="plot-axis" x1={LEFT} x2={W - RIGHT} y1={H - BOTTOM} y2={H - BOTTOM} />
        <text class="plot-tick" x={W - RIGHT} y={H - 4} text-anchor="end">
          time in ns
        </text>
        <text class="plot-tick" x={LEFT + 4} y={TOP + 2}>
          distance², in nm²
        </text>
        <line
          class="plot-water"
          x1={x()(range().first)}
          x2={x()(range().last)}
          y1={y()(6 * props.alone * range().first)}
          y2={y()(6 * props.alone * range().last)}
        />
        <Show when={shown()}>
          {(one) => (
            <line
              class="plot-mark"
              x1={x()(one().time)}
              x2={x()(one().time)}
              y1={TOP}
              y2={H - BOTTOM}
            />
          )}
        </Show>
        <For each={props.points} keyed={({ time }) => time}>
          {(one) => (
            <>
              <Show when={one().error < 0.6 * one().msd}>
                <line
                  class="plot-error"
                  x1={x()(one().time)}
                  x2={x()(one().time)}
                  y1={y()(one().msd + one().error)}
                  y2={y()(Math.max(range().low, one().msd - one().error))}
                />
              </Show>
              <circle class="plot-point" cx={x()(one().time)} cy={y()(one().msd)} r="4" />
            </>
          )}
        </For>
      </svg>
      <Show when={shown()}>
        {(one) => (
          <div class="plot-note" style={{ left: `${Math.min(55, (100 * x()(one().time)) / W)}%` }}>
            After {duration(one().time)}: {short(Math.sqrt(one().msd))} nm from where they were.
            Alone in water: {short(Math.sqrt(6 * props.alone * one().time))} nm.
          </div>
        )}
      </Show>
    </figure>
  );
}

/** Speed against crowding, as far as someone has tried. */
export function ResultsPlot(props: {
  results: readonly { readonly filled: number; readonly share: number; readonly error: number }[];
}) {
  const most = createMemo(() => Math.max(0.3, ...props.results.map(({ filled }) => filled)) * 1.1);
  const x = createMemo(() => scale(0, most(), LEFT, W - RIGHT, false));
  const y = scale(0, 1.05, H - BOTTOM, TOP, false);
  return (
    <figure class="plot">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Speed of spreading against crowding">
        <For each={[0, 0.25, 0.5, 0.75, 1]}>
          {(value) => (
            <>
              <line class="plot-grid" x1={LEFT} x2={W - RIGHT} y1={y(value)} y2={y(value)} />
              <text class="plot-tick" x={LEFT - 6} y={y(value) + 4} text-anchor="end">
                {percent(value)}
              </text>
            </>
          )}
        </For>
        <For each={[0, 0.1, 0.2, 0.3, 0.4].filter((value) => value <= most())}>
          {(value) => (
            <text class="plot-tick" x={x()(value)} y={H - BOTTOM + 15} text-anchor="middle">
              {percent(value)}
            </text>
          )}
        </For>
        <line class="plot-axis" x1={LEFT} x2={W - RIGHT} y1={H - BOTTOM} y2={H - BOTTOM} />
        <text class="plot-tick" x={W - RIGHT} y={H - 4} text-anchor="end">
          of the space is filled
        </text>
        <text class="plot-tick" x={W - RIGHT} y={y(1) + 14} text-anchor="end">
          of the speed in water
        </text>
        <For each={props.results} keyed={({ filled }) => filled}>
          {(one) => (
            <>
              <line
                class="plot-error"
                x1={x()(one().filled)}
                x2={x()(one().filled)}
                y1={y(one().share + one().error)}
                y2={y(one().share - one().error)}
              />
              <circle class="plot-point" cx={x()(one().filled)} cy={y(one().share)} r="4.5" />
            </>
          )}
        </For>
      </svg>
    </figure>
  );
}
