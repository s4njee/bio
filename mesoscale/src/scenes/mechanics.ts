import type { Stage } from '../worker/messages';
import {
  ease,
  fixed,
  move,
  orientation,
  type SceneMotion,
  shaped,
  slide,
  xyz,
} from './motion-tools';
import { about, after, between, by, length, minus, plus, turned, unit, type V3 } from './turns';

const UP: V3 = [0, 1, 0];

export function muscleMotion(stage: Stage): SceneMotion {
  const pulling = shaped(stage, 'pullingHeads');
  const filaments = fixed(stage).filter(({ molecule }) =>
    ['thinThread', 'tropomyosin', 'troponin'].includes(molecule),
  );
  const end = stage.facts.pullingHeads!.marks.end as V3;
  const neck = shaped(stage, 'necks');
  const { beads } = stage.shapes.necks!;
  const ends = Array.from({ length: pulling.places.length / 8 }, (_, k) => {
    const i = k * 8;
    const at = xyz(pulling.places, i);
    const anchor = plus(at, turned(orientation(pulling.places, i), end));
    return { anchor, away: unit([anchor[0] - at[0], anchor[1] - at[1], 0]) };
  });
  const threads: { start: number; stop: number; away: V3 }[] = [];
  let start = 0;
  for (let i = 4; i <= beads.length; i += 4) {
    const tip = xyz(beads, i - 4);
    if (i < beads.length && length(minus(tip, xyz(beads, i))) < 1.1) continue;
    const { away } = ends.reduce((nearest, next) =>
      length(minus(next.anchor, tip)) < length(minus(nearest.anchor, tip)) ? next : nearest,
    );
    threads.push({ start, stop: i, away });
    start = i;
  }

  return (seconds, target) => {
    const t = seconds % 4.8;
    const slideBy = -12 * (ease((t - 0.75) / 1.35) - ease((t - 2.65) / 1.65));
    const lift = 3.5 * (1 - ease(t / 0.75) + ease((t - 2.15) / 0.5));
    for (const group of filaments) slide(target, group, [0, 0, slideBy]);
    move(target, pulling, (places, i) => {
      const { away } = ends[i / 8]!;
      places.set(plus(xyz(places, i), [lift * away[0], lift * away[1], slideBy]), i);
    });
    const links = beads.slice();
    for (const { start, stop, away } of threads) {
      for (let i = start; i < stop; i += 4) {
        const t = (i - start) / Math.max(4, stop - start - 4);
        links.set(plus(xyz(beads, i), by([lift * away[0], lift * away[1], slideBy], t)), i);
      }
    }
    target.setBeads(neck.key, links);
  };
}

export function ciliumMotion(stage: Stage): SceneMotion {
  const parts = fixed(stage);
  const depth = stage.size[2];
  return (seconds, target) => {
    const swing = Math.sin((seconds * Math.PI) / 1.55);
    // Every part at the same depth follows the same moving cross-section.
    const slices = Array.from({ length: depth + 1 }, (_, i) => {
      const fraction = i / depth;
      const offset = 28 * swing * fraction ** 2;
      const tangent = Math.atan((56 * swing * fraction) / depth);
      return { offset, turn: about(UP, tangent) };
    });
    for (const group of parts) {
      move(target, group, (places, i) => {
        const [x, y, z] = xyz(places, i);
        const slice = Math.max(0, Math.min(depth, Math.round(z + depth / 2)));
        const { offset, turn } = slices[slice]!;
        const [across, , fore] = turned(turn, [x, 0, 0]);
        places.set([across + offset, y, z + fore], i);
        places.set(after(turn, orientation(places, i)), i + 4);
      });
    }
  };
}

export function redCellMotion(stage: Stage): SceneMotion {
  const parts = fixed(stage);
  return (seconds, target) => {
    const t = seconds % 6;
    const pressure = ease((t - 0.4) / 1.7) - ease((t - 2.8) / 2.1);
    // A small patch stretches in one direction and narrows in the other, keeping its area.
    const across = 1 - 0.082 * pressure;
    const along = 1 / across;
    for (const group of parts) {
      move(target, group, (places, i) => {
        const [x, y, z] = xyz(places, i);
        const wave = x / 52;
        const slope = (5 * pressure * Math.cos(wave)) / 52;
        const turn = orientation(places, i);
        const normal = turned(turn, UP);
        const adjust = between(normal, [
          normal[0] * across,
          normal[1] + slope * normal[0],
          normal[2] * along,
        ]);
        places.set([x * across, y + 5 * pressure * Math.sin(wave), z * along], i);
        places.set(after(adjust, turn), i + 4);
      });
    }
  };
}
