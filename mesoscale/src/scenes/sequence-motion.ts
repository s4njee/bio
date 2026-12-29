import type { Stage } from '../worker/messages';
import {
  clamp,
  ease,
  fixed,
  mix,
  move,
  type SceneMotion,
  shaped,
  slide,
  xyz,
} from './motion-tools';
import { length, minus, type V3 } from './turns';

export function phageMotion(stage: Stage): SceneMotion {
  const thread = shaped(stage, 'threadIn');
  const { beads, parts } = stage.shapes.threadIn!;
  const coil = shaped(stage, 'woundHalf');
  const wound = stage.shapes.woundHalf!.beads;

  return (seconds, target) => {
    const t = seconds % 11;
    const drawn = ease((t - 0.65) / 8.3);
    const grown = 18 + (parts.length - 18) * drawn;
    const entering = beads.slice();
    for (let i = 0; i < parts.length; i++) entering[4 * i + 3]! *= clamp(grown - i);
    target.setBeads(thread.key, entering);
    // The short length shown going through the needle comes from the inside of the coil.
    const remaining = wound.slice();
    const end = (wound.length - (grown - 18) * 4) / 4;
    for (let i = Math.floor(end); i < wound.length / 4; i++)
      remaining[4 * i + 3]! *= clamp(end - i);
    target.setBeads(coil.key, remaining);
  };
}

export function rodMotion(stage: Stage): SceneMotion {
  const alpha = shaped(stage, 'activeAlpha');
  const origin = xyz(alpha.places, 0);
  const pde = shaped(stage, 'pde6');
  const bridges = Array.from({ length: pde.places.length / 8 }, (_, i) => xyz(pde.places, i * 8));
  // Prefer a PDE on the exposed face of the same disc rather than crossing a disc membrane.
  const near = ([x, y, z]: V3) =>
    Math.hypot(x - origin[0], 4 * (y - origin[1] - 7), 1.6 * (z - origin[2]));
  const destination = bridges.reduce((best, at) => (near(at) < near(best) ? at : best));
  const ions = shaped(stage, 'rodIon');

  return (seconds, target) => {
    const t = seconds % 10;
    const go = ease((t - 1.2) / 3.85);
    slide(target, alpha, [
      mix(0, destination[0] - origin[0] - 4, go),
      mix(0, destination[1] - origin[1] - 2, go) + 2 * Math.sin(Math.PI * go),
      mix(0, destination[2] - origin[2], go),
    ]);
    move(target, ions, (places, i) => {
      const phase = ((i / 8) % 4) / 4;
      const drift = (phase + t * 0.85) % 1;
      places[i]! += drift * 24 - phase * 24 - 3;
      places[i + 3] =
        ease(drift / 0.1) * (1 - ease((drift - 0.85) / 0.15)) * (1 - ease((t - 5.3 - phase) / 1.5));
    });
  };
}

export function budMotion(stage: Stage): SceneMotion {
  const cage = shaped(stage, 'dynaminPair');
  const membrane = shaped(stage, 'budLipid');
  const finished = fixed(stage).filter(
    ({ molecule, shape }) =>
      shape === 'closedBudLipid' ||
      ['clathrin', 'oneClathrin', 'ironReceptor', 'ap2'].includes(molecule),
  );
  const free = xyz(finished.find(({ molecule }) => molecule === 'oneClathrin')!.places, 0);
  // The cutaway shows three different buds. Only the free vesicle and its contents travel inward.
  const shells = finished.map((group) => ({
    group,
    indices: Array.from({ length: group.places.length / 8 }, (_, k) => k * 8).filter(
      (k) => group.shape === 'closedBudLipid' || length(minus(xyz(group.places, k), free)) < 30,
    ),
  }));

  return (seconds, target) => {
    const t = seconds % 10.5;
    const pinch = ease((t - 0.7) / 4.2);
    const detach = ease((t - 4.9) / 4.1);
    move(target, cage, (places, i) => {
      places[i] = -10 + (places[i]! + 10) * (1 - 0.22 * pinch);
      places[i + 2]! *= 1 - 0.22 * pinch;
    });
    move(target, membrane, (places, i) => {
      const [x, y, z] = xyz(places, i);
      const grip = (1 - ease(Math.abs(y - 47) / 10)) * (1 - ease((Math.hypot(x + 10, z) - 8) / 6));
      places[i] = -10 + (x + 10) * (1 - 0.36 * pinch * grip);
      places[i + 2] = z * (1 - 0.36 * pinch * grip);
    });
    for (const { group, indices } of shells) {
      const places = group.places.slice();
      for (const k of indices) places[k + 1]! -= 17 * detach;
      target.setPlaces(group.key, places);
    }
  };
}
