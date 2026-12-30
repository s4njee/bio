import { DISTANCE, rotate } from './camera';
import type { Scene, Vec3, View } from './types';

/** Rays across the middle half of the picture, on each side. */
const RAYS = 9;
/** Of what the rays meet, this share is nearer than what is sharp. */
const SHARE = 0.4;
/** More marked atoms than this are everywhere, such as all of one element. */
const FEW = 6;

/**
 * How far from the viewer the lens is sharp, in ångströms. An atom that is marked comes first.
 * Otherwise it is what one sees in the middle of the picture: the middle itself can be hidden inside a crystal.
 */
export function focusOf(scene: Scene, view: View, perspective: boolean, aspect: number): number {
  const away = DISTANCE * view.height;
  const { centre } = scene;
  const place = (p: Vec3): Vec3 => {
    const [x, y, z] = rotate(view.rotation, [
      p[0] - centre[0] - view.offset[0],
      p[1] - centre[1] - view.offset[1],
      p[2] - centre[2] - view.offset[2],
    ]);
    return [x, y, away - z];
  };
  const marked = scene.balls.filter((ball) => ball.marked);
  if (marked.length > 0 && marked.length <= FEW) {
    return marked.reduce((sum, { position }) => sum + place(position)[2], 0) / marked.length;
  }

  // Where the rays go through the plane in the middle, a quarter of the picture to each side.
  const half = view.height / 4;
  const wide = half * Math.min(1.5, aspect);
  const at = (i: number) => (2 * i) / (RAYS - 1) - 1;
  const met = new Float64Array(RAYS * RAYS).fill(Infinity);
  for (const ball of scene.balls) {
    if ((ball.alpha ?? 1) < 0.6) continue;
    const [x, y, far] = place(ball.position);
    if (far <= ball.radius) continue;
    // As large and as far to the side as it looks from the viewer.
    const scale = perspective ? away / far : 1;
    const radius = ball.radius * scale;
    const [cx, cy] = [x * scale, y * scale];
    if (Math.abs(cx) > wide + radius || Math.abs(cy) > half + radius) continue;
    for (let i = 0; i < RAYS; i++) {
      const dx = at(i) * wide - cx;
      if (Math.abs(dx) >= radius) continue;
      for (let k = 0; k < RAYS; k++) {
        const dy = at(k) * half - cy;
        const inside = radius * radius - dx * dx - dy * dy;
        if (inside <= 0) continue;
        const one = far - Math.sqrt(inside) / scale;
        if (one < met[RAYS * i + k]!) met[RAYS * i + k] = one;
      }
    }
  }
  const hits = [...met].filter(Number.isFinite).sort((p, q) => p - q);
  if (hits.length > 0) return hits[Math.floor(SHARE * hits.length)]!;
  // A grain has only faces, and one sees those in front.
  const isGrain = scene.balls.length === 0 && scene.patches.length > 0;
  return place(centre)[2] - (isGrain ? 0.55 * scene.radius : 0);
}
