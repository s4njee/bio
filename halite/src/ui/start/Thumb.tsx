import { createMemo, For } from 'solid-js';
import type { LibraryEntry } from '../../data/library';
import { loadEntry } from '../../data/library';
import { lookAlong, multiply, about, rotate } from '../../engine/camera';
import { neighbourhoodOf, placesOf, radiusOf } from '../../model/atoms';
import { colorizer } from '../../model/scene';
import { type CrystalObject, DEFAULT_VIEW } from '../../model/types';
import { toHex } from '../theme/element-colors';

const TURN = multiply(
  about([1, 0, 0], 0.3),
  multiply(about([0, 1, 0], -0.4), lookAlong([0, 1, 0], [0, 0, 1])),
);

/** For a file that didn't load, perhaps because the network is gone. */
const NOTHING: Awaited<ReturnType<typeof sketch>> = { size: 1, cx: 0, cy: 0, parts: [] };

/** A flat picture of one cell, drawn from the structure itself. */
async function sketch(entry: LibraryEntry) {
  const crystal = await loadEntry(entry);
  const object: CrystalObject = {
    name: entry.id,
    source: { kind: 'library', id: entry.id },
    crystal,
    view: { ...DEFAULT_VIEW, complete: false, limits: entry.limits ?? {} },
  };
  const colorOf = colorizer(object);
  const places = placesOf(object);
  const at = new Map(places.map((place) => [place.key, rotate(TURN, place.position)]));
  const all = [...at.values()];
  const [low, high] = [0, 1]
    .map((i) => all.map((p) => p[i]!))
    .flatMap((xs) => [[Math.min(...xs), Math.max(...xs)]]) as [number[], number[]];
  const size = Math.max(low[1]! - low[0]!, high[1]! - high[0]!) + 2;
  const [cx, cy] = [(low[0]! + low[1]!) / 2, (high[0]! + high[1]!) / 2];
  const hood = neighbourhoodOf(crystal, object.view.limits);
  const parts = places.flatMap((place) => {
    const [x, y, z] = at.get(place.key)!;
    const ball = {
      z,
      x,
      y,
      r: 0.42 * radiusOf(object, place.atom.site, 'atomic') * (size / 9) ** 0.4,
      color: toHex(colorOf(place.atom, place.fraction)),
    };
    const sticks = hood.of(place.atom).flatMap(({ atom, shift }) => {
      const other = at.get(`${atom.index}@${shift.map((n, i) => n + place.shift[i]!).join(':')}`);
      return other
        ? [
            {
              z: z - 0.4 * Math.abs(z - other[2]) - 0.3,
              x,
              y,
              x2: (x + other[0]) / 2,
              y2: (y + other[1]) / 2,
              color: ball.color,
            },
          ]
        : [];
    });
    return [ball, ...sticks];
  });
  return { size, cx, cy, parts: parts.sort((p, q) => p.z - q.z) };
}

export function Thumb(props: { entry: LibraryEntry }) {
  const drawn = createMemo(() => sketch(props.entry).catch(() => NOTHING));
  return (
    <svg
      class="drawing"
      viewBox={`${-drawn().size / 2} ${-drawn().size / 2} ${drawn().size} ${drawn().size}`}
      aria-hidden="true"
    >
      <For each={drawn().parts}>
        {(part) =>
          'r' in part ? (
            <circle
              cx={part.x - drawn().cx}
              cy={drawn().cy - part.y}
              r={part.r}
              fill={part.color}
              stroke="#09090c"
              stroke-width={drawn().size / 110}
            />
          ) : (
            <line
              x1={part.x - drawn().cx}
              y1={drawn().cy - part.y}
              x2={part.x2 - drawn().cx}
              y2={drawn().cy - part.y2}
              stroke={part.color}
              stroke-width={drawn().size / 45}
            />
          )
        }
      </For>
    </svg>
  );
}
