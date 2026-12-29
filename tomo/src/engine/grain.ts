/**
 * A fine surface that isn't in the scan. It is worked out from where a point lies in the resting
 * shape, so it moves, stretches and squeezes with the beat.
 */
export interface Grain {
  /** 1 for strands of muscle, 0 for the soft surface of blood. */
  readonly strands: number;
  /** The long axis around which strands wind, and a point on it, in twentieths of a millimetre. */
  readonly axis: readonly [number, number, number];
  readonly middle: readonly [number, number, number];
}

export const GRAIN_VERTEX = /* glsl */ `
  attribute vec3 rest;
  varying vec3 vRest;`;

export const GRAIN = /* glsl */ `
  varying vec3 vRest;
  uniform vec3 grainAxis, grainMiddle;
  uniform float strands;
  float grainHash(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float grainNoise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(grainHash(i), grainHash(i + vec3(1, 0, 0)), f.x),
          mix(grainHash(i + vec3(0, 1, 0)), grainHash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(grainHash(i + vec3(0, 0, 1)), grainHash(i + vec3(1, 0, 1)), f.x),
          mix(grainHash(i + vec3(0, 1, 1)), grainHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  /** How high the surface is at a point, in mm. */
  float grainAt(vec3 place) {
    vec3 p = (place - grainMiddle) / 20.0;
    if (strands > 0.5) {
      // Unwound around the long axis, strands that wind around it become straight.
      vec3 side = normalize(cross(grainAxis, vec3(0.0, 1.0, 0.0)));
      vec3 other = cross(grainAxis, side);
      float along = dot(p, grainAxis);
      vec2 flat_ = vec2(dot(p, side), dot(p, other));
      float turn = along * 0.055;
      flat_ = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * flat_;
      flat_ += 1.6 * (vec2(grainNoise(p * 0.13), grainNoise(p * 0.13 + 7.0)) - 0.5);
      float wide = grainNoise(vec3(flat_ * 0.3, along * 0.06));
      float fine = grainNoise(vec3(flat_ * 0.72 + 9.0, along * 0.13));
      float hair = grainNoise(vec3(flat_ * 1.7 + 3.0, along * 0.22));
      return 0.62 * wide + 0.34 * (1.0 - abs(2.0 * fine - 1.0)) + 0.07 * hair;
    }
    return 0.3 * grainNoise(p * 0.28) + 0.15 * grainNoise(p * 0.7 + 5.0) + 0.035 * grainNoise(p * 1.9);
  }`;

/** Tilts the normal where the grain rises, and makes the furrows a little darker. */
export const GRAIN_NORMAL = /* glsl */ `
  {
    vec3 px = dFdx(vRest), py = dFdy(vRest);
    // Far away the grain is finer than a pixel, and would only flicker.
    float near = 1.0 - smoothstep(9.0, 24.0, max(length(px), length(py)));
    float here = grainAt(vRest);
    vec2 rise = vec2(grainAt(vRest + px), grainAt(vRest + py)) - here;
    vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
    vec3 rx = cross(sy, normal), ry = cross(normal, sx);
    float det = dot(sx, rx) * faceDirection;
    vec3 slope = sign(det) * (rise.x * rx + rise.y * ry) * grainScale * near;
    normal = normalize(abs(det) * normal - slope);
    float deep = strands > 0.5 ? smoothstep(0.75, 0.2, here) : 0.4 * smoothstep(0.3, 0.08, here);
    diffuseColor.rgb *= 1.0 - 0.38 * deep * near;
  }`;
