import { createMemo } from 'solid-js';
import { useApp } from '../../state/app';

const [WIDE, HIGH, LEFT, LOW] = [260, 104, 30, 18];

/** How much blood is in a room over one beat, with a mark for now. */
export function Fill(props: { ml: readonly number[]; color: string }) {
  const app = useApp();
  const top = createMemo(() => Math.ceil(Math.max(...props.ml) / 20) * 20);
  const x = (i: number) => LEFT + (i / props.ml.length) * (WIDE - LEFT - 6);
  const y = (ml: number) => 8 + (1 - ml / top()) * (HIGH - LOW - 8);
  // The first moment again at the end, because the next beat follows.
  const line = createMemo(() =>
    [...props.ml, props.ml[0]!].map((ml, i) => `${x(i).toFixed(1)},${y(ml).toFixed(1)}`).join(' '),
  );
  const most = () => Math.round(Math.max(...props.ml));
  const least = () => Math.round(Math.min(...props.ml));
  const seconds = () => ((app.body()?.beat?.ms ?? 0) / 1000).toFixed(2);
  return (
    <figure class="fill">
      <svg
        viewBox={`0 0 ${WIDE} ${HIGH}`}
        role="img"
        aria-label={`Blood in this room over one beat: ${most()} ml at most, ${least()} ml at least`}
      >
        <line class="fill-axis" x1={LEFT} x2={WIDE - 6} y1={y(0)} y2={y(0)} />
        <line class="fill-axis" x1={LEFT} x2={WIDE - 6} y1={y(top())} y2={y(top())} />
        <text x={LEFT - 6} y={y(0) + 3} text-anchor="end">
          0
        </text>
        <text x={LEFT - 6} y={y(top()) + 3} text-anchor="end">
          {top()}
        </text>
        <text x={LEFT} y={HIGH - 4}>
          0 s
        </text>
        <text x={WIDE - 6} y={HIGH - 4} text-anchor="end">
          {seconds()} s
        </text>
        <polyline class="fill-line" points={line()} style={{ stroke: props.color }} />
        <line class="fill-now" x1={x(app.moment())} x2={x(app.moment())} y1={y(top())} y2={y(0)} />
        <circle
          class="fill-dot"
          cx={x(app.moment())}
          cy={y(props.ml[app.moment()] ?? 0)}
          r="4"
          style={{ fill: props.color }}
        />
      </svg>
      <figcaption class="faint">
        Blood in this room in ml, over one beat. Now: {Math.round(props.ml[app.moment()] ?? 0)} ml.
      </figcaption>
    </figure>
  );
}
