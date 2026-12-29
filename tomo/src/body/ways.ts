/** The three colours for directions: how much red, green and blue light each has, and as a page writes it. */
export const WAYS = [
  { name: 'Left and right', light: [1, 0.1, 0.07], color: '#ff594b' },
  { name: 'Up and down', light: [0.1, 0.28, 1], color: '#5990ff' },
  { name: 'Front and back', light: [0.1, 0.85, 0.16], color: '#59ed6f' },
] as const;

const vec = (v: readonly number[]) => `vec3(${v.map((n) => n.toFixed(3)).join(', ')})`;

/** For a shader: the colour of a direction, given as left, up and front. */
export const COLOR_OF_WAY = /* glsl */ `
  vec3 colorOfWay(vec3 way) {
    vec3 much = way * way / max(dot(way, way), 1e-6);
    return much.x * ${vec(WAYS[0].light)} + much.y * ${vec(WAYS[1].light)} + much.z * ${vec(WAYS[2].light)};
  }`;
