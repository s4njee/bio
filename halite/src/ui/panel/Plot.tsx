import { createMemo, createSignal, For, onSettled, Show } from 'solid-js';
import { formatIndices, type Peak, patternCurve } from '../../crystal';
import type { MeasuredPattern } from '../../model/types';

const FROM = 10;
const TO = 90;
const STEP = 0.05;
const HEIGHT = 170;
const PAD = { left: 30, right: 8, top: 26, bottom: 30 } as const;

const TICKS = [20, 40, 60, 80] as const;

interface Frame {
  readonly width: number;
  readonly height: number;
}

const xOf = (angle: number, { width }: Frame) =>
  PAD.left + ((angle - FROM) / (TO - FROM)) * (width - PAD.left - PAD.right);
const yOf = (percent: number, { height }: Frame) =>
  height - PAD.bottom - (percent / 100) * (height - PAD.top - PAD.bottom);

/** The curve as a path, with one point for each half pixel at most. */
function pathOf(
  peaks: readonly Peak[],
  options: { wavelength: number; size: number; bare?: boolean | undefined },
  frame: Frame,
): string {
  const curve = patternCurve(peaks, { ...options, from: FROM, to: TO, step: STEP });
  const top = Math.max(1, ...curve);
  const per = Math.max(1, Math.floor(curve.length / (2 * frame.width)));
  const points: string[] = [];
  for (let i = 0; i < curve.length; i += per) {
    // The highest of the points that share a place, so that no peak is lost between them.
    let value = 0;
    for (let k = i; k < Math.min(curve.length, i + per); k++) value = Math.max(value, curve[k]!);
    points.push(
      `${xOf(FROM + i * STEP, frame).toFixed(1)} ${yOf((100 * value) / (options.bare ? top : Math.max(100, top)), frame).toFixed(1)}`,
    );
  }
  return `M${points.join('L')}`;
}

/** The measurement, stretched so that its lowest point is 0 and its highest 100. */
function measuredPath({ points }: MeasuredPattern, frame: Frame): string {
  const seen = points.filter(([angle]) => angle >= FROM && angle <= TO);
  if (seen.length < 2) return '';
  const values = seen.map(([, value]) => value);
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const per = Math.max(1, Math.floor(seen.length / (2 * frame.width)));
  const drawn: string[] = [];
  for (let i = 0; i < seen.length; i += per) {
    const value = Math.max(...values.slice(i, i + per));
    drawn.push(
      `${xOf(seen[i]![0], frame).toFixed(1)} ${yOf((100 * (value - low)) / (high - low || 1), frame).toFixed(1)}`,
    );
  }
  return `M${drawn.join('L')}`;
}

/** Names for the strongest peaks, as long as they don't run into each other. */
function namesFor(peaks: readonly Peak[], frame: Frame): Peak[] {
  const named: Peak[] = [];
  for (const peak of [...peaks]
    .filter(({ angle }) => angle > FROM && angle < TO)
    .sort((p, q) => q.intensity - p.intensity)) {
    if (peak.intensity < 4 || named.length >= 8) break;
    if (named.every((one) => Math.abs(xOf(one.angle, frame) - xOf(peak.angle, frame)) > 30))
      named.push(peak);
  }
  return named;
}

/** Strength against angle. Pointing at a peak names it, and a click chooses it. */
export function Plot(props: {
  name: string;
  peaks: readonly Peak[];
  wavelength: number;
  size: number;
  /** The indices of the peak whose planes are shown. */
  shown: string | null;
  onChoose?: (peak: Peak) => void;
  /** Without names for peaks, as those of a glass mean nothing. */
  bare?: boolean;
  measured?: MeasuredPattern | null;
}) {
  const [width, setWidth] = createSignal(300);
  const [near, setNear] = createSignal<Peak | null>(null);
  let holder!: HTMLDivElement;
  onSettled(() => {
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.max(200, entry!.contentRect.width)),
    );
    observer.observe(holder);
    return () => observer.disconnect();
  });
  const frame = (): Frame => ({ width: width(), height: HEIGHT });
  const path = createMemo(() =>
    pathOf(
      props.peaks,
      { wavelength: props.wavelength, size: props.size, bare: props.bare },
      frame(),
    ),
  );
  const names = createMemo(() => (props.bare ? [] : namesFor(props.peaks, frame())));
  const chosen = () => props.peaks.find(({ hkl }) => hkl.join() === props.shown) ?? null;
  const point = (event: PointerEvent) => {
    if (props.bare) return;
    const x = event.clientX - holder.getBoundingClientRect().left;
    const visible = props.peaks.filter(({ intensity, angle }) => intensity >= 0.5 && angle < TO);
    const now = frame();
    const best = visible.reduce<Peak | null>((nearest, peak) => {
      const far = (one: Peak) => Math.abs(xOf(one.angle, now) - x);
      return !nearest || far(peak) < far(nearest) ? peak : nearest;
    }, null);
    setNear(best && Math.abs(xOf(best.angle, now) - x) < 14 ? best : null);
  };
  return (
    <div class="plot" ref={holder}>
      <svg
        width={width()}
        height={HEIGHT}
        role="img"
        aria-label={
          props.bare
            ? `X-ray pattern of ${props.name}: broad humps, and no sharp peaks.`
            : `X-ray pattern of ${props.name}. The strongest peaks are ${names()
                .slice(0, 3)
                .map(({ hkl, angle }) => `${formatIndices(hkl)} at ${angle.toFixed(1)} degrees`)
                .join(', ')}. The table below lists all.`
        }
        onPointerMove={point}
        onPointerLeave={() => setNear(null)}
        onClick={() => near() && props.onChoose?.(near()!)}
        style={{ cursor: near() && props.onChoose ? 'pointer' : undefined }}
      >
        <For each={[50, 100]}>
          {(percent) => (
            <line
              class="plot-grid"
              x1={PAD.left}
              x2={width() - PAD.right}
              y1={yOf(percent, frame())}
              y2={yOf(percent, frame())}
            />
          )}
        </For>
        <For each={[0, 50, 100]}>
          {(percent) => (
            <text
              class="plot-tick"
              x={PAD.left - 5}
              y={yOf(percent, frame())}
              text-anchor="end"
              dominant-baseline="central"
            >
              {percent}
            </text>
          )}
        </For>
        <line
          class="plot-axis"
          x1={PAD.left}
          x2={width() - PAD.right}
          y1={yOf(0, frame())}
          y2={yOf(0, frame())}
        />
        <For each={TICKS}>
          {(angle) => (
            <text
              class="plot-tick"
              x={xOf(angle, frame())}
              y={HEIGHT - PAD.bottom + 13}
              text-anchor="middle"
            >
              {angle}°
            </text>
          )}
        </For>
        <text class="plot-tick" x={(PAD.left + width()) / 2} y={HEIGHT - 3} text-anchor="middle">
          Angle 2θ
        </text>
        <text class="plot-name" x={PAD.left} y={11}>
          {props.name}
        </text>
        <Show when={near() ?? chosen()}>
          {(peak) => (
            <line
              class="plot-mark"
              x1={xOf(peak().angle, frame())}
              x2={xOf(peak().angle, frame())}
              y1={PAD.top - 4}
              y2={yOf(0, frame())}
            />
          )}
        </Show>
        <Show when={props.measured}>
          {(one) => <path class="plot-line plot-measured" d={measuredPath(one(), frame())} />}
        </Show>
        <path class="plot-line" d={path()} />
        <For each={names()}>
          {(peak) => (
            <text
              class="plot-peak"
              x={xOf(peak.angle, frame())}
              y={yOf(Math.min(100, peak.intensity), frame()) - 5}
              text-anchor="middle"
            >
              {formatIndices(peak.hkl)}
            </text>
          )}
        </For>
      </svg>
      <Show when={props.measured}>
        {(one) => (
          <ul class="plot-legend">
            <li>
              <span class="plot-key" /> Calculated
            </li>
            <li>
              <span class="plot-key plot-key-measured" /> Measured: {one().name}
            </li>
          </ul>
        )}
      </Show>
      <Show when={near()}>
        {(peak) => (
          <div
            class="plot-note"
            role="tooltip"
            style={{
              left: `${Math.min(Math.max(0, xOf(peak().angle, frame()) - 70), width() - 150)}px`,
            }}
          >
            <strong>{formatIndices(peak().hkl)}</strong> {peak().angle.toFixed(2)}°,{' '}
            {peak().intensity.toFixed(0)} %
            <br />
            Planes {peak().spacing.toFixed(3)} Å apart
          </div>
        )}
      </Show>
    </div>
  );
}

const INK = '#1c1f26';

/** The same for a report: dark on white, each pattern over the next, along one axis. */
export async function plotFigure(
  patterns: readonly {
    readonly name: string;
    readonly peaks: readonly Peak[];
    readonly size: number;
    readonly bare: boolean;
    readonly measured?: MeasuredPattern | null;
  }[],
  wavelength: number,
): Promise<HTMLCanvasElement> {
  const frame: Frame = { width: 900, height: 330 };
  const height = frame.height * patterns.length;
  const canvas = document.createElement('canvas');
  canvas.width = 2 * frame.width;
  canvas.height = 2 * height;
  const context = canvas.getContext('2d')!;
  context.scale(2, 2);
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, frame.width, height);
  patterns.forEach(({ name, peaks, size, bare, measured }, i) => {
    context.save();
    context.translate(0, i * frame.height);
    const font = '14px "Xcalibur Inter", system-ui, sans-serif';
    context.font = `600 ${font}`;
    context.fillStyle = INK;
    context.textBaseline = 'middle';
    context.fillText(name, PAD.left, 12);
    context.font = font;
    context.textAlign = 'center';
    for (const angle of TICKS)
      context.fillText(`${angle}°`, xOf(angle, frame), frame.height - PAD.bottom + 12);
    context.fillText('Angle 2θ', frame.width / 2, frame.height - 6);
    context.strokeStyle = '#9aa0aa';
    context.beginPath();
    context.moveTo(PAD.left, yOf(0, frame));
    context.lineTo(frame.width - PAD.right, yOf(0, frame));
    context.stroke();
    context.lineWidth = 1.6;
    context.lineJoin = 'round';
    if (measured) {
      context.strokeStyle = '#b06f00';
      context.stroke(new Path2D(measuredPath(measured, frame)));
      context.textAlign = 'right';
      context.fillStyle = '#b06f00';
      context.fillText(`Measured: ${measured.name}`, frame.width - PAD.right, 12);
      context.textAlign = 'center';
    }
    context.strokeStyle = '#1f5fc4';
    context.stroke(new Path2D(pathOf(peaks, { wavelength, size, bare }, frame)));
    context.fillStyle = INK;
    for (const peak of bare ? [] : namesFor(peaks, frame))
      context.fillText(
        formatIndices(peak.hkl),
        xOf(peak.angle, frame),
        yOf(Math.min(100, peak.intensity), frame) - 9,
      );
    context.restore();
  });
  return canvas;
}
