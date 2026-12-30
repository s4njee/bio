import { DISTANCE, invert, rotate } from './camera';
import type { Group, Hit, Quaternion, Vec3, View } from './types';

export interface Ray {
  readonly origin: Vec3;
  readonly direction: Vec3;
}

/** The line of sight through a place in the picture; its half height is 1. */
export function rayFor(view: View, x: number, y: number): Ray {
  const back = invert(view.rotation);
  const away = DISTANCE * view.height;
  const n = Math.hypot(x / 2, y / 2, DISTANCE);
  const eye = rotate(back, [0, 0, away]);
  return {
    origin: [eye[0] + view.offset[0], eye[1] + view.offset[1], eye[2] + view.offset[2]],
    direction: rotate(back, [x / 2 / n, y / 2 / n, -DISTANCE / n]),
  };
}

/** The first copy that a ray meets. */
export const pick = (...given: Parameters<typeof meet>): Hit | null => meet(...given)?.hit ?? null;

/** The first copy that a ray meets, and how far away it is. */
export function meet(
  groups: readonly Group[],
  isShown: (group: Group) => boolean,
  ray: Ray,
  /** Copies whose middle is farther to the front than this are cut away. */
  cut: number,
  /** What of the crowd is left out. */
  isCleared: (x: number, y: number, z: number) => boolean,
): { readonly hit: Hit; readonly distance: number } | null {
  const [ox, oy, oz] = ray.origin;
  const [dx, dy, dz] = ray.direction;
  let nearest = Infinity;
  let found: Hit | null = null;
  for (const group of groups) {
    if (!isShown(group)) continue;
    const { places, body } = group;
    const reach2 = body.reach ** 2;
    const byBead = cutsByBead(body.reach);
    for (let i = 0; i < places.length; i += 8) {
      const size = places[i + 3]!;
      if (size <= 0) continue;
      const [x, y, z] = [places[i]!, places[i + 1]!, places[i + 2]!];
      if (!byBead && z > cut) continue;
      if (group.crowd && isCleared(x, y, z)) continue;
      const [rx, ry, rz] = [x - ox, y - oy, z - oz];
      const along = rx * dx + ry * dy + rz * dz;
      if (along - body.reach > nearest) continue;
      if (rx * rx + ry * ry + rz * rz - along * along > reach2) continue;
      // Into the copy's own frame, where its balls are.
      const back = invert([
        places[i + 4]!,
        places[i + 5]!,
        places[i + 6]!,
        places[i + 7]!,
      ] as Quaternion);
      const o = rotate(back, [-rx, -ry, -rz]);
      const d = rotate(back, ray.direction);
      const { beads } = body;
      for (let k = 0; k < beads.length; k += 4) {
        const [bx, by, bz, r] = [beads[k]!, beads[k + 1]!, beads[k + 2]!, beads[k + 3]!];
        if (r <= 0) continue;
        const [px, py, pz] = [bx - o[0], by - o[1], bz - o[2]];
        const t = px * d[0] + py * d[1] + pz * d[2];
        const off = r * r - (px * px + py * py + pz * pz - t * t);
        if (off < 0) continue;
        const enter = t - Math.sqrt(off);
        if (enter >= nearest || enter < 0) continue;
        if (byBead && rotate(invert(back), [bx, by, bz])[2] + z > cut) continue;
        nearest = enter;
        found = { group: group.key, index: i / 8 };
      }
    }
  }
  return found && { hit: found, distance: nearest };
}

/** Things this large are cut through, and smaller ones are left whole or left out. */
export const cutsByBead = (reach: number): boolean => reach > 25;
