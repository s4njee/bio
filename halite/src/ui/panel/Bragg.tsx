import { createMemo, createSignal, For, onSettled, Show } from 'solid-js';
import { formatIndices, type Peak } from '../../crystal';
import type { CrystalObject } from '../../model/types';
import { Slider } from '../DrawingOptions';
import { Text } from './Term';

const WIDTH = 320;
const TOP = 78;
/** Between the two planes, in units of the drawing. */
const GAP = 54;
const REACH = 150;

/** A wave along a ray, as points. `phase` is in turns, at the start of the ray. */
function wave(
  from: readonly [number, number],
  to: readonly [number, number],
  length: number,
  phase: number,
): string {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const long = Math.hypot(dx, dy);
  const [ux, uy] = [dx / long, dy / long];
  const points: string[] = [];
  for (let s = 0; s <= long; s += 2) {
    const up = 6 * Math.sin(2 * Math.PI * (s / length + phase));
    points.push(
      `${(from[0] + ux * s - uy * up).toFixed(1)} ${(from[1] + uy * s + ux * up).toFixed(1)}`,
    );
  }
  return `M${points.join('L')}`;
}

/** Two planes, two rays, and how far the second one lags behind. */
export function Bragg(props: {
  object: CrystalObject;
  peaks: readonly Peak[];
  wavelength: number;
}) {
  const [chosen, setChosen] = createSignal(0);
  const [theta, setTheta] = createSignal(20);
  const [time, setTime] = createSignal(0);
  const peak = () => props.peaks[Math.min(chosen(), props.peaks.length - 1)];
  const d = () => peak()?.spacing ?? 3;
  const best = () => (peak()?.angle ?? 40) / 2;

  let holder!: HTMLElement;
  onSettled(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    let visible = false;
    const tick = (now: number) => {
      setTime((now / 1600) % 1);
      frame = visible ? requestAnimationFrame(tick) : 0;
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry!.isIntersecting;
      if (visible && !frame) frame = requestAnimationFrame(tick);
    });
    observer.observe(holder);
    return () => {
      visible = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  });

  const lag = createMemo(() => (2 * d() * Math.sin((theta() * Math.PI) / 180)) / props.wavelength);
  const strength = () => Math.cos(Math.PI * lag()) ** 2;
  const rays = createMemo(() => {
    const angle = (theta() * Math.PI) / 180;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const length = (props.wavelength / d()) * GAP;
    const middle = WIDTH / 2;
    return [0, 1].map((i) => {
      const y = TOP + i * GAP;
      const start = [middle - REACH * c, y - REACH * s] as const;
      const end = [middle + REACH * c, y - REACH * s] as const;
      // In step along a line across the beam: the lower ray is already further along at its start.
      const phase = (i * GAP * s) / length - time();
      return {
        in: wave(start, [middle, y], length, phase),
        out: wave([middle, y], end, length, phase + REACH / length),
      };
    });
  });
  const detour = createMemo(() => {
    const angle = (theta() * Math.PI) / 180;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const [x, y] = [WIDTH / 2, TOP + GAP];
    const extra = GAP * s;
    return [
      `M${x - extra * c} ${y - extra * s}L${x} ${y}L${x + extra * c} ${y - extra * s}`,
      `M${x} ${TOP}L${x - extra * c} ${y - extra * s}M${x} ${TOP}L${x + extra * c} ${y - extra * s}`,
    ];
  });

  return (
    <section ref={(element) => (holder = element)}>
      <h3>Why only at some angles?</h3>
      <p>
        <Text text="One wave is reflected by the upper [[plane]], the other by the one below, and has to go further. Turn the crystal with the slider until they are in step again: that is [[bragg|Bragg’s law]]." />
      </p>
      <svg
        class="bragg"
        viewBox={`0 0 ${WIDTH} 160`}
        role="img"
        aria-label={`The lower wave goes ${lag().toFixed(2)} wavelengths further. Together they have ${Math.round(100 * strength())} percent of the full strength.`}
      >
        <For each={[0, 1]}>
          {(i) => (
            <>
              <line
                class="bragg-plane"
                x1="10"
                x2={WIDTH - 10}
                y1={TOP + i * GAP}
                y2={TOP + i * GAP}
              />
              <For each={[-4, -3, -2, -1, 0, 1, 2, 3, 4]}>
                {(k) => (
                  <circle class="bragg-atom" cx={WIDTH / 2 + k * 34} cy={TOP + i * GAP} r="4" />
                )}
              </For>
            </>
          )}
        </For>
        <path class="bragg-foot" d={detour()[1]} />
        <path class="bragg-detour" d={detour()[0]} />
        <For each={rays()}>
          {(ray, i) => (
            <>
              <path class={`bragg-wave bragg-wave-${i()}`} d={ray.in} />
              <path class={`bragg-wave bragg-wave-${i()}`} d={ray.out} />
            </>
          )}
        </For>
      </svg>
      <Slider
        label="Angle θ"
        min={4}
        max={80}
        step={0.1}
        value={theta()}
        text={`${theta().toFixed(1)}°`}
        onInput={setTheta}
      />
      <p role="status">
        The lower wave goes <strong class="number">{lag().toFixed(2)}</strong> wavelengths further.{' '}
        {Math.abs(lag() - Math.round(lag())) < 0.03 && lag() > 0.5
          ? 'A whole number: they add up, and there is a peak.'
          : strength() < 0.1
            ? 'Half a wavelength off: they cancel.'
            : 'Not quite in step.'}
      </p>
      <div class="meter" role="img" aria-label={`Strength ${Math.round(100 * strength())} percent`}>
        <span style={{ width: `${100 * strength()}%` }} />
      </div>
      <Show when={peak()}>
        {(one) => (
          <>
            <label class="choice">
              <span>For the planes</span>
              <select
                value={chosen()}
                onChange={(event) => setChosen(Number(event.currentTarget.value))}
              >
                <For each={props.peaks.slice(0, 12)}>
                  {({ hkl, spacing }, i) => (
                    <option value={i()}>
                      {formatIndices(hkl)}, {spacing.toFixed(2)} Å apart
                    </option>
                  )}
                </For>
              </select>
            </label>
            <details>
              <summary>The formula</summary>
              <p>
                The detour is 2 d sin θ. It has to be a whole number of wavelengths: n λ = 2 d sin
                θ. With λ = {props.wavelength.toFixed(3)} Å and d = {d().toFixed(3)} Å, the first
                angle is θ = {best().toFixed(2)}°, so the peak is at 2θ = {one().angle.toFixed(2)}°.
              </p>
              <p>
                With only two planes, the change is gradual. In a crystal there are thousands, and
                all angles but the right one are cancelled.
              </p>
              <button
                type="button"
                class="link"
                onClick={() => setTheta(Math.round(best() * 10) / 10)}
              >
                Go to that angle
              </button>
            </details>
          </>
        )}
      </Show>
    </section>
  );
}
