import { DISTANCE, invert, rotate } from './camera';
import type { Ball, Scene, Vec3, View } from './types';

/** From the middle of the picture, as parts of half its height: right and up. */
export function rayFor(view: View, centre: Vec3, perspective: boolean, x: number, y: number) {
  const back = invert(view.rotation);
  const half = view.height / 2;
  const away = DISTANCE * view.height;
  const middle: Vec3 = [
    centre[0] + view.offset[0],
    centre[1] + view.offset[1],
    centre[2] + view.offset[2],
  ];
  const at = (p: Vec3): Vec3 => {
    const q = rotate(back, p);
    return [q[0] + middle[0], q[1] + middle[1], q[2] + middle[2]];
  };
  const origin = perspective ? at([0, 0, away]) : at([x * half, y * half, away + 1e4]);
  const through = at([x * half, y * half, 0]);
  const d: Vec3 = [through[0] - origin[0], through[1] - origin[1], through[2] - origin[2]];
  const n = Math.hypot(...d);
  return { origin, direction: [d[0] / n, d[1] / n, d[2] / n] as Vec3 };
}

/** How far along a ray an ellipsoid begins, or null if the ray misses it. */
function meetEllipsoid(
  centre: Vec3,
  axes: NonNullable<Ball['axes']>,
  origin: Vec3,
  direction: Vec3,
): number | null {
  let [a, b, c] = [0, 0, -1];
  for (const axis of axes) {
    const size = Math.hypot(...axis);
    // As with balls, a little easier to hit than it looks.
    const by = 1 / (size * (size + 0.06));
    let [rel, way] = [0, 0];
    for (let i = 0; i < 3; i++) {
      rel += (origin[i]! - centre[i]!) * axis[i]! * by;
      way += direction[i]! * axis[i]! * by;
    }
    a += way * way;
    b += rel * way;
    c += rel * rel;
  }
  const inside = b * b - a * c;
  return inside < 0 ? null : (-b - Math.sqrt(inside)) / a;
}

/**
 * The ball that a ray meets first. A few thousand spheres take well under a millisecond, so there
 * is no need to ask the graphics card. What can hardly be seen can't be picked.
 */
export function pickBall(
  scene: Scene,
  { origin, direction }: { origin: Vec3; direction: Vec3 },
): Ball | null {
  let best: Ball | null = null;
  let nearest = Infinity;
  for (const ball of scene.balls) {
    if ((ball.alpha ?? 1) < 0.15) continue;
    if (ball.axes) {
      const t = meetEllipsoid(ball.position, ball.axes, origin, direction);
      if (t !== null && t < nearest) [best, nearest] = [ball, t];
      continue;
    }
    const x = origin[0] - ball.position[0];
    const y = origin[1] - ball.position[1];
    const z = origin[2] - ball.position[2];
    const b = x * direction[0] + y * direction[1] + z * direction[2];
    // Small balls are easier to hit than they look.
    const inside = b * b - (x * x + y * y + z * z) + (ball.radius + 0.06) ** 2;
    if (inside < 0) continue;
    const t = -b - Math.sqrt(inside);
    if (t < nearest) [best, nearest] = [ball, t];
  }
  return best;
}
