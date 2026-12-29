import type { Stage } from '../worker/messages';
import { ease, fixed, mix, move, type SceneMotion, shaped, slide } from './motion-tools';
import { about, plus, STILL, turned, type V3 } from './turns';

export function tracksMotion(stage: Stage): SceneMotion {
  const cargo = fixed(stage).find(({ molecule }) => molecule === 'vesicle')!;
  const heads = shaped(stage, 'kinesinHead');
  const stride = stage.facts.tubulin!.marks.repeat as number;
  const stalks = ['stalk0', 'stalk3'].map((id) => {
    const { beads, parts } = stage.shapes[id]!;
    return {
      key: shaped(stage, id).key,
      beads,
      parts,
      lengths: [0, 1, 2].map((part) => parts.filter((p) => p === part).length),
    };
  });

  return (seconds, target) => {
    const secondsInLoop = seconds % 7.4;
    const feet = new Float32Array(8);
    for (let motor = 0; motor < 2; motor++) {
      const steps = Math.max(0, Math.min(6, (secondsInLoop - 0.45 - 0.16 * motor) / 0.88));
      const landed = Math.floor(steps);
      const phase = steps - landed;
      for (let foot = 0; foot < 2; foot++) {
        const i = 4 * motor + 2 * foot;
        const swinging = landed % 2 === foot;
        const moved = Math.floor((landed + 1 - foot) / 2) + (swinging ? ease(phase) : 0);
        feet[i] = stride * (2 * moved - 3);
        feet[i + 1] = swinging ? 4 * Math.sin(Math.PI * phase) : 0;
      }
    }
    const parcelX = (feet[0]! + feet[2]! + feet[4]! + feet[6]!) / 4;
    const bob = 0.2 * (feet[1]! + feet[3]! + feet[5]! + feet[7]!);
    slide(target, cargo, [parcelX, bob, 0]);
    move(target, heads, (places, i) => {
      places[i]! += feet[i / 4]!;
      places[i + 1]! += feet[i / 4 + 1]!;
    });
    for (const [i, stalk] of stalks.entries()) {
      const beads = stalk.beads.slice();
      const offset = 4 * i;
      const middleX = (feet[offset]! + feet[offset + 2]!) / 2;
      const middleY = (feet[offset + 1]! + feet[offset + 3]!) / 2;
      const ends: Record<number, readonly [number, number, number, number]> = {
        0: [feet[offset]!, feet[offset + 1]!, middleX, middleY],
        2: [feet[offset + 2]!, feet[offset + 3]!, middleX, middleY],
        1: [middleX, middleY, parcelX, bob],
      };
      const seen = [0, 0, 0];
      stalk.parts.forEach((part, k) => {
        const [x, y, nextX, nextY] = ends[part]!;
        const t = seen[part]!++ / Math.max(1, stalk.lengths[part]! - 1);
        beads[4 * k]! += mix(x, nextX, t);
        beads[4 * k + 1]! += mix(y, nextY, t);
      });
      target.setBeads(stalk.key, beads);
    }
  };
}

export function synapseMotion(stage: Stage): SceneMotion {
  const key = shaped(stage, 'messenger').key;
  const { beads, parts } = stage.shapes.messenger!;
  const front = stage.size[2] / 2;
  const mouth: V3 = [
    4,
    -26 + 2.5 * Math.sin(front / 23) + 3 * Math.sin(4 / 31 + 1) + 12,
    front - 1,
  ];

  return (seconds, target) => {
    const t = seconds % 9;
    const cloud = beads.slice();
    parts.forEach((part, i) => {
      if (part === 0) return;
      const order = ((i * 1619) % 1009) / 1009;
      const k = 4 * i;
      const launch = 0.7 + 3.1 * order;
      if (part === 2) {
        cloud[k + 3]! *= 1 - ease((t - launch) / 0.65);
        return;
      }
      const released = t - launch;
      const down = ease(released / 2.5);
      const spread = ease(released / 3.1);
      cloud[k] = mix(mouth[0], beads[k]!, spread) + spread * (order - 0.5) * 5 * Math.sin(t + i);
      cloud[k + 1] = mix(mouth[1], beads[k + 1]!, down);
      cloud[k + 2] = mix(mouth[2], beads[k + 2]!, spread);
      cloud[k + 3]! *= ease(released / 0.4) * (1 - 0.75 * ease((t - 6.8 - order) / 1.4));
    });
    target.setBeads(key, cloud);
  };
}

export function nucleusMotion(stage: Stage): SceneMotion {
  const carrier = shaped(stage, 'importin');
  const cargo = shaped(stage, 'importCargo');
  return (seconds, target) => {
    const t = seconds % 10;
    const enter = ease((t - 0.7) / 6.7);
    const letGo = ease((t - 7.3) / 1.7);
    const at: V3 = [
      mix(10, -11, enter) * (0.65 + 0.35 * Math.cos(4 * enter)),
      mix(49, -37, enter),
      -8,
    ];
    const turn = about([0, 1, 0], Math.sin(Math.PI * enter) * 0.65);
    target.setPlaces(carrier.key, new Float32Array([...at, 1, ...turn]));
    target.setPlaces(
      cargo.key,
      new Float32Array([
        ...plus(at, turned(turn, [4.5 + 10 * letGo, -7 * letGo, -3 * letGo])),
        1,
        ...STILL,
      ]),
    );
  };
}
