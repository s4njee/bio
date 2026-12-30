/** What every shader shares. Views look down -z; depth is even from the near side to the far one. */
const COMMON = /* wgsl */ `
struct Frame {
  rotation: mat3x3f,
  middle: vec3f,        // in the middle of the picture
  away: f32,            // from the viewer to the middle
  half: vec2f,          // half of the picture, in ångströms
  jitter: vec2f,        // part of a pixel, in clip space
  size: vec2f,          // in pixels
  near: f32,
  far: f32,
  front: f32,           // where fading starts and ends
  back: f32,
  fade: f32,
  perspective: f32,
  background: vec3f,
  outlines: f32,
  shadows: f32,
  time: f32,            // since the scene changed, in seconds
  ratio: f32,           // pixels of the screen for each of the page
  turn: f32,            // changes from frame to frame
  sides: array<vec4f, 3>,  // of the box that balls are cut to, and where the low one is
  spans: vec4f,         // from low to high; the last is 0 without a box
  lamp: vec4f,          // where it is; the last is 0 without one
  glow: vec4f,          // its colour, and how far it is from the middle of the scene
  lens: vec4f,          // how much things lean by their distance from the third, which is sharp,
                        // and how fast the blur within this frame grows
  looks: vec4f,         // how many times each pixel looks for the blur and for the lamp
};
@group(0) @binding(0) var<uniform> frame: Frame;

fn toView(p: vec3f) -> vec3f {
  return frame.rotation * (p - frame.middle) - vec3f(0, 0, frame.away);
}
fn toClip(p: vec3f) -> vec4f {
  let w = select(1.0, -p.z / frame.away, frame.perspective > 0.5);
  // Each frame looks through another place in the lens, and what is sharp stays where it is.
  let seen = p.xy + frame.lens.xy * (-p.z - frame.lens.z);
  return vec4f(seen / frame.half + frame.jitter * w, 0.5 * w, w);
}
fn eye() -> vec3f { return vec3f(frame.lens.xy * frame.lens.z, 0); }
fn toDepth(z: f32) -> f32 {
  return clamp((-z - frame.near) / (frame.far - frame.near), 0.0, 1.0);
}
struct Ray { origin: vec3f, direction: vec3f };
fn rayThrough(p: vec3f) -> Ray {
  if (frame.perspective > 0.5) { return Ray(eye(), normalize(p - eye())); }
  let way = vec3f(-frame.lens.xy, -1);
  return Ray(p + way * p.z, normalize(way));
}
fn unpack(color: u32) -> vec3f {
  return vec3f(f32((color >> 16u) & 255u), f32((color >> 8u) & 255u), f32(color & 255u)) / 255.0;
}
// One light over the viewer's left shoulder, a weak one from below, and a small highlight.
fn lit(color: vec3f, normal: vec3f, direction: vec3f, place: vec3f) -> vec3f {
  if (frame.lamp.w > 0.5) { return lamplit(color, normal, direction, place); }
  let key = normalize(vec3f(-0.45, 0.65, 0.75));
  let fill = normalize(vec3f(0.6, -0.5, 0.4));
  let day = pow(max(dot(normal, key), 0.0), 0.9);
  let shine = pow(max(dot(reflect(direction, normal), key), 0.0), 42.0);
  let base = color * color * (3.0 - 2.0 * color) * 0.25 + color * 0.75;
  return base * (0.36 + 0.72 * day + 0.12 * max(dot(normal, fill), 0.0)) + vec3f(0.2 * shine);
}
// A lamp near by: what is close to it is brighter, and what is turned away is left to a cool sky.
fn lampAt(place: vec3f) -> vec4f {
  let to = (frame.lamp.xyz - place) / frame.glow.w;
  let far = length(to);
  return vec4f(to / far, clamp(2.0 / (1.0 + far * far), 0.45, 1.35));
}
fn lamplit(color: vec3f, normal: vec3f, direction: vec3f, place: vec3f) -> vec3f {
  let key = lampAt(place);
  let day = pow(max(dot(normal, key.xyz), 0.0), 0.9) * key.w;
  let shine = pow(max(dot(reflect(direction, normal), key.xyz), 0.0), 42.0) * key.w;
  let sky = max(dot(normal, normalize(vec3f(0.6, -0.5, 0.4))), 0.0);
  let base = color * color * (3.0 - 2.0 * color) * 0.25 + color * 0.75;
  return base * (vec3f(0.25, 0.27, 0.32) + frame.glow.rgb * 0.9 * day + vec3f(0.09, 0.12, 0.17) * sky)
    + frame.glow.rgb * 0.24 * shine;
}
fn faded(color: vec3f, z: f32) -> vec3f {
  let t = clamp((-z - frame.front) / max(1e-3, frame.back - frame.front), 0.0, 1.0);
  return mix(color, frame.background, t * frame.fade);
}
// Differs from pixel to pixel, and goes evenly through all numbers from frame to frame, each time
// that it is asked in another way.
fn random(p: vec2f, way: f32) -> f32 {
  let still = fract(52.9829189 * fract(dot(p, vec2f(0.06711056, 0.00583715))));
  return fract(still + frame.turn * way);
}
// New things grow in, the near ones first. Below zero they were there before.
fn grown(birth: f32) -> f32 {
  if (birth < 0.0) { return 1.0; }
  let t = clamp((frame.time - 0.45 * birth) / 0.35, 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}
`;

const SURFACE = /* wgsl */ `
struct Surface {
  @location(0) color: vec4f,
  @location(1) normal: vec4f,
  @builtin(frag_depth) depth: f32,
};
struct Glass {
  @location(0) color: vec4f,
  @builtin(frag_depth) depth: f32,
};
fn surface(color: vec3f, normal: vec3f, z: f32) -> Surface {
  return Surface(vec4f(color, 1), vec4f(normal * 0.5 + 0.5, 1), toDepth(z));
}
fn glass(color: vec3f, alpha: f32, z: f32) -> Glass {
  return Glass(vec4f(faded(color, z) * alpha, alpha), toDepth(z));
}
`;

export const BALLS = /* wgsl */ `
${COMMON}
${SURFACE}
struct Ball {
  @location(0) sphere: vec4f,
  @location(1) colors: vec2u,
  @location(2) more: vec4f,     // share of the second colour, alpha, mark, birth
  @location(3) u: vec3f,        // for an ellipsoid: what makes it round
  @location(4) v: vec3f,
  @location(5) w: vec3f,
};
struct Out {
  @builtin(position) clip: vec4f,
  @location(0) place: vec3f,
  @location(1) @interpolate(flat) sphere: vec4f,
  @location(2) @interpolate(flat) colors: vec2u,
  @location(3) @interpolate(flat) more: vec4f,
  @location(4) @interpolate(flat) u: vec3f,
  @location(5) @interpolate(flat) v: vec3f,
  @location(6) @interpolate(flat) w: vec3f,
};
@vertex fn vertex(@builtin(vertex_index) i: u32, ball: Ball) -> Out {
  let corner = vec2f(f32(i & 1u), f32(i >> 1u)) * 2.0 - 1.0;
  let centre = toView(ball.sphere.xyz);
  let size = max(1e-3, grown(ball.more.w));
  let radius = ball.sphere.w * size;
  // Seen at a slant, a ball needs a little more room.
  var place = centre + vec3f(corner * radius * sqrt(1.0 + dot(frame.lens.xy, frame.lens.xy)), 0);
  if (frame.perspective > 0.5) {
    // A square that faces the viewer and hides the whole ball.
    let far = length(centre - eye());
    let ahead = (centre - eye()) / far;
    let right = normalize(cross(ahead, vec3f(0, 1, 0)));
    let up = cross(right, ahead);
    let wide = radius / sqrt(max(0.05, 1.0 - (radius * radius) / (far * far)));
    place = centre + (right * corner.x + up * corner.y) * wide;
  }
  return Out(toClip(place), place, vec4f(centre, radius), ball.colors, ball.more,
    frame.rotation * ball.u / size, frame.rotation * ball.v / size, frame.rotation * ball.w / size);
}
struct Hit { place: vec3f, normal: vec3f, color: vec3f };
fn hit(in: Out) -> Hit {
  let ray = rayThrough(in.place);
  // In a space where the ball is round and has the radius one.
  let isRound = dot(in.u, in.u) == 0.0;
  var toUnit = mat3x3f(1, 0, 0, 0, 1, 0, 0, 0, 1) * (1.0 / in.sphere.w);
  if (!isRound) { toUnit = transpose(mat3x3f(in.u, in.v, in.w)); }
  // From the nearest place to the middle, so that nothing is lost by large numbers.
  let ahead = dot(in.sphere.xyz - ray.origin, ray.direction);
  let rel = toUnit * (ray.origin + ray.direction * ahead - in.sphere.xyz);
  let way = toUnit * ray.direction;
  let a = dot(way, way);
  let b = dot(rel, way);
  let inside = b * b - a * (dot(rel, rel) - 1.0);
  if (inside < 0.0) { discard; }
  var enter = ahead + (-b - sqrt(inside)) / a;
  var leave = ahead + (-b + sqrt(inside)) / a;
  var side = vec3f(0);
  if (frame.spans.w > 0.0) {
    // Where the ray is inside of the box as well.
    for (var i = 0; i < 3; i++) {
      let n = frame.sides[i].xyz;
      let size = length(n);
      let start = dot(n, ray.origin) - frame.sides[i].w;
      let speed = dot(n, ray.direction);
      let span = frame.spans[i];
      if (abs(speed) < 1e-6 * size) {
        if (start < -1e-4 || start > span + 1e-4) { discard; }
        continue;
      }
      let one = -start / speed;
      let two = (span - start) / speed;
      if (min(one, two) > enter) {
        enter = min(one, two);
        side = -n * sign(speed) / size;
      }
      leave = min(leave, max(one, two));
    }
    if (enter >= leave) { discard; }
  }
  let place = ray.origin + ray.direction * enter;
  let unit = toUnit * (place - in.sphere.xyz);
  let normal = select(normalize(transpose(toUnit) * unit), side, dot(side, side) > 0.5);
  var color = unpack(in.colors.x);
  if (!isRound) {
    // Rings where it is cut in half along its axes show how it lies.
    let off = min(abs(unit.x), min(abs(unit.y), abs(unit.z)));
    color *= mix(0.3, 1.0, smoothstep(0.03, 0.055, off));
  }
  if (in.more.x > 0.0) {
    // Cut like a cake, about an axis that stays with the crystal.
    let own = transpose(frame.rotation) * normal;
    let around = atan2(own.y, own.x) / 6.2831853 + 0.5;
    if (around < in.more.x) { color = unpack(in.colors.y); }
    if (abs(around - in.more.x) < 0.006 || around < 0.006 || around > 0.994) { color *= 0.35; }
  }
  color = lit(color, normal, ray.direction, place);
  if (in.more.z > 0.5) {
    let rim = smoothstep(0.55, 0.8, 1.0 + dot(normal, ray.direction));
    color = mix(color, vec3f(1.0, 0.96, 0.78), rim);
  }
  return Hit(place, normal, color);
}
@fragment fn solid(in: Out) -> Surface {
  let h = hit(in);
  return surface(h.color, h.normal, h.place.z);
}
@fragment fn clear(in: Out) -> Glass {
  let h = hit(in);
  // A bubble is thicker at its edge.
  let edge = 1.0 - abs(h.normal.z);
  return glass(h.color, in.more.y * (0.6 + 0.4 * edge) * grown(in.more.w), h.place.z);
}
`;

export const RODS = /* wgsl */ `
${COMMON}
${SURFACE}
struct Rod {
  @location(0) start: vec4f,    // and the radius
  @location(1) end: vec4f,      // and the birth
  @location(2) colors: vec2u,
  @location(3) more: vec2f,     // alpha, dashes
};
struct Out {
  @builtin(position) clip: vec4f,
  @location(0) place: vec3f,
  @location(1) @interpolate(flat) start: vec4f,
  @location(2) @interpolate(flat) end: vec3f,
  @location(3) @interpolate(flat) colors: vec2u,
  @location(4) @interpolate(flat) more: vec3f,
};
const BOX = array<vec3f, 14>(
  vec3f(-1, 1, 1), vec3f(1, 1, 1), vec3f(-1, -1, 1), vec3f(1, -1, 1), vec3f(1, -1, -1),
  vec3f(1, 1, 1), vec3f(1, 1, -1), vec3f(-1, 1, 1), vec3f(-1, 1, -1), vec3f(-1, -1, 1),
  vec3f(-1, -1, -1), vec3f(1, -1, -1), vec3f(-1, 1, -1), vec3f(1, 1, -1));
@vertex fn vertex(@builtin(vertex_index) i: u32, rod: Rod) -> Out {
  let a = toView(rod.start.xyz);
  let b = toView(rod.end.xyz);
  // Never thinner than a pixel, or far lines would break up.
  let pixel = 2.0 * frame.half.y / frame.size.y;
  let radius = max(rod.start.w, 0.55 * pixel * frame.ratio);
  let axis = normalize(b - a);
  let side = normalize(cross(axis, select(vec3f(0, 1, 0), vec3f(1, 0, 0), abs(axis.y) > 0.9)));
  let other = cross(axis, side);
  var corner = BOX[i];
  let along = mix(a, b, corner.z * 0.5 + 0.5);
  let place = along + (side * corner.x + other * corner.y) * radius * 1.02 + axis * corner.z * 0.01;
  return Out(toClip(place), place, vec4f(a, radius), b, rod.colors,
    vec3f(rod.more, grown(rod.end.w)));
}
struct Hit { place: vec3f, normal: vec3f, color: vec3f };
fn hit(in: Out) -> Hit {
  let ray = rayThrough(in.place);
  let axis = in.end - in.start.xyz;
  let rel = ray.origin - in.start.xyz;
  let aa = dot(axis, axis);
  let ad = dot(axis, ray.direction);
  let af = dot(axis, rel);
  let k2 = aa - ad * ad;
  let k1 = aa * dot(rel, ray.direction) - af * ad;
  let k0 = aa * dot(rel, rel) - af * af - in.start.w * in.start.w * aa;
  let inside = k1 * k1 - k2 * k0;
  if (inside < 0.0) { discard; }
  var t = (-k1 - sqrt(inside)) / k2;
  var along = af + t * ad;
  var normal: vec3f;
  if (along > 0.0 && along < aa) {
    normal = (rel + t * ray.direction - axis * along / aa) / in.start.w;
  } else {
    let end = select(aa, 0.0, along <= 0.0);
    t = (end - af) / ad;
    if (abs(k1 + k2 * t) >= sqrt(inside)) { discard; }
    along = end;
    normal = axis * sign(end - 0.5 * aa) / sqrt(aa);
  }
  let part = along / aa;
  if (in.more.y > 0.0 && fract(part * in.more.y + 0.25) > 0.5) { discard; }
  // Rods grow from both ends.
  if (min(part, 1.0 - part) > 0.5 * in.more.z + 0.001) { discard; }
  let color = unpack(select(in.colors.x, in.colors.y, part > 0.5));
  let place = ray.origin + t * ray.direction;
  return Hit(place, normal, lit(color, normal, ray.direction, place));
}
@fragment fn solid(in: Out) -> Surface {
  let h = hit(in);
  return surface(h.color, h.normal, h.place.z);
}
@fragment fn clear(in: Out) -> Glass {
  let h = hit(in);
  return glass(h.color, in.more.x, h.place.z);
}
`;

export const MESH = /* wgsl */ `
${COMMON}
${SURFACE}
struct Corner {
  @location(0) position: vec3f,
  @location(1) normal: vec3f,
  @location(2) color: u32,
  @location(3) alpha: f32,
};
struct Out {
  @builtin(position) clip: vec4f,
  @location(0) place: vec3f,
  @location(1) normal: vec3f,
  @location(2) @interpolate(flat) color: u32,
  @location(3) @interpolate(flat) alpha: f32,
};
@vertex fn vertex(corner: Corner) -> Out {
  let place = toView(corner.position);
  return Out(toClip(place), place, frame.rotation * corner.normal, corner.color, corner.alpha);
}
fn facing(in: Out) -> vec3f {
  let n = normalize(in.normal);
  return select(n, -n, dot(n, rayThrough(in.place).direction) > 0.0);
}
@fragment fn solid(in: Out) -> Surface {
  let n = facing(in);
  return surface(lit(unpack(in.color), n, vec3f(0, 0, -1), in.place), n, in.place.z);
}
@fragment fn clear(in: Out) -> Glass {
  let n = facing(in);
  var light = vec3f(0.62 + 0.5 * max(dot(n, normalize(vec3f(-0.45, 0.65, 0.75))), 0.0));
  if (frame.lamp.w > 0.5) {
    let key = lampAt(in.place);
    light = vec3f(0.55, 0.57, 0.62) + frame.glow.rgb * 0.5 * key.w * max(dot(n, key.xyz), 0.0);
  }
  let color = unpack(in.color) * light;
  return glass(color, in.alpha, in.place.z);
}
`;

const SCREEN = /* wgsl */ `
@vertex fn vertex(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0, 0, 1);
}
`;

/** Puts together the solid parts: corners get darker, edges get a line, and far things fade. */
export const COMPOSE = /* wgsl */ `
${COMMON}
${SCREEN}
@group(1) @binding(0) var colors: texture_2d<f32>;
@group(1) @binding(1) var normals: texture_2d<f32>;
@group(1) @binding(2) var depths: texture_depth_2d;

fn depthAt(p: vec2i) -> f32 {
  return textureLoad(depths, clamp(p, vec2i(0), vec2i(frame.size) - 1), 0);
}
fn zAt(depth: f32) -> f32 { return frame.near + depth * (frame.far - frame.near); }
/** What toClip does, backwards. */
fn placeOf(at: vec2f, z: f32) -> vec3f {
  let w = select(1.0, z / frame.away, frame.perspective > 0.5);
  let clip = (at / frame.size - 0.5) * vec2f(2, -2) - frame.jitter;
  return vec3f(clip * w * frame.half - frame.lens.xy * (z - frame.lens.z), -z);
}
@fragment fn fragment(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let p = vec2i(at.xy);
  let depth = depthAt(p);
  if (depth >= 1.0) { return vec4f(0); }
  let z = zAt(depth);
  let normal = textureLoad(normals, p, 0).xyz * 2.0 - 1.0;
  var color = textureLoad(colors, p, 0).rgb;
  // Pixels for each ångström at this depth.
  let scale = 0.5 * frame.size.y / frame.half.y *
    select(1.0, frame.away / max(z, 1e-3), frame.perspective > 0.5);

  if (frame.shadows > 0.5) {
    var hidden = 0.0;
    let turn = random(at.xy, 0.61803399) * 6.2831853;
    let reach = 2.4;
    for (var i = 0; i < 10; i++) {
      let r = sqrt((f32(i) + 0.5) / 10.0);
      let angle = turn + f32(i) * 2.3999632;
      let step = vec2f(cos(angle), sin(angle)) * r * reach;
      let q = p + vec2i(vec2f(step.x, -step.y) * scale);
      let other = depthAt(q);
      if (other >= 1.0) { continue; }
      let to = vec3f(step, z - zAt(other));
      let far = length(to);
      hidden += max(0.0, dot(normal, to / max(far, 1e-3)) - 0.12) * smoothstep(2.6 * reach, 0.4 * reach, far);
    }
    color *= clamp(1.0 - 1.9 * hidden / 10.0, 0.22, 1.0);
  }

  if (frame.lamp.w > 0.5) {
    // What is in the way of the lamp, as far as one can see it. Its place shakes, for soft edges.
    let at3 = placeOf(at.xy, z);
    let shaken = vec3f(random(at.yx + 17.0, 0.81917251), random(at.xy + 43.0, 0.67104361), random(at.yx + 71.0, 0.54970048)) - 0.5;
    let way = normalize(frame.lamp.xyz + shaken * 0.35 * frame.glow.w - at3);
    let start = random(at.xy + 9.0, 0.41421356);
    var blocked = 0.0;
    if (dot(way, normal) > 0.02) {
      for (var i = 0; i < i32(frame.looks.y); i++) {
        let far = 0.25 + 7.0 * pow((f32(i) + start) / frame.looks.y, 1.6);
        let there = at3 + normal * 0.06 + way * far;
        let clip = toClip(there);
        let q = vec2i((clip.xy / clip.w * vec2f(0.5, -0.5) + 0.5) * frame.size);
        if (any(q < vec2i(0)) || any(q >= vec2i(frame.size))) { break; }
        let other = depthAt(q);
        let over = -there.z - zAt(other);
        if (other < 1.0 && over > 0.08 && over < 2.6) { blocked = 1.0 - 0.6 * far / 7.25; break; }
      }
    }
    color *= mix(vec3f(1), vec3f(0.42, 0.46, 0.54), blocked);
  }

  if (frame.outlines > 0.5) {
    let w = max(1, i32(round(frame.ratio)));
    var step = 0.0;
    var bend = 0.0;
    for (var i = 0; i < 4; i++) {
      let d = array<vec2i, 4>(vec2i(1, 0), vec2i(-1, 0), vec2i(0, 1), vec2i(0, -1))[i] * w;
      let other = depthAt(p + d);
      // Only behind an edge, so that what is in front keeps its size.
      step = max(step, z - zAt(other));
      if (other < 1.0) {
        let n = textureLoad(normals, clamp(p + d, vec2i(0), vec2i(frame.size) - 1), 0).xyz * 2.0 - 1.0;
        bend = max(bend, 1.0 - dot(n, normal));
      }
    }
    color *= 1.0 - 0.75 * smoothstep(0.35, 0.9, step);
    color *= 1.0 - 0.45 * smoothstep(0.5, 1.1, bend);
  }
  return vec4f(faded(color, -z), 1);
}
`;

/**
 * The blur of a lens in one frame: each pixel is the mean of those whose blur reaches it. While
 * things move, that is all of the blur. Once they are still, the frames look through the lens
 * themselves, and this only fills the gaps between the places they look through.
 */
export const BLUR = /* wgsl */ `
${COMMON}
${SCREEN}
@group(1) @binding(0) var light: texture_2d<f32>;
@group(1) @binding(1) var normals: texture_2d<f32>;
@group(1) @binding(2) var depths: texture_depth_2d;

struct Blurred { @location(0) color: vec4f };
/** How far a pixel is blurred, in pixels. */
fn spread(p: vec2i) -> vec2f {
  let depth = textureLoad(depths, p, 0);
  if (depth >= 1.0) { return vec2f(0, 1e6); }
  let z = frame.near + depth * (frame.far - frame.near);
  let scale = 0.5 * frame.size.y / frame.half.y *
    select(1.0, frame.away / max(z, 1e-3), frame.perspective > 0.5);
  return vec2f(min(frame.lens.w * abs(z - frame.lens.z) * scale, 0.03 * frame.size.y), z);
}
@fragment fn fragment(@builtin(position) at: vec4f) -> Blurred {
  let p = vec2i(at.xy);
  let own = spread(p);
  var sum = textureLoad(light, p, 0);
  var count = 1.0;
  let most = min(0.03 * frame.size.y,
    frame.lens.w * max(frame.far - frame.lens.z, frame.lens.z - frame.near) * 0.5 * frame.size.y / frame.half.y);
  let turn = 6.2831853 * random(at.xy, 0.61803399);
  let looks = i32(frame.looks.x);
  if (most < 0.5) { return Blurred(sum); }
  for (var i = 0; i < looks; i++) {
    let r = sqrt((f32(i) + 0.5) / f32(looks)) * most;
    let angle = turn + f32(i) * 2.3999632;
    let q = clamp(p + vec2i(round(vec2f(cos(angle), sin(angle)) * r)), vec2i(0), vec2i(frame.size) - 1);
    let other = spread(q);
    // What is behind doesn't spill over what is sharp in front of it. The empty part has no blur of
    // its own, and shows through what is blurred.
    var reach = other.x;
    if (other.y > own.y) { reach = own.x; }
    let share = smoothstep(r - 1.0, r + 1.0, reach);
    sum += textureLoad(light, q, 0) * share;
    count += share;
  }
  return Blurred(sum / count);
}
`;

/** Adds a frame to those before it. */
export const ADD = /* wgsl */ `
${SCREEN}
@group(0) @binding(0) var picture: texture_2d<f32>;
@fragment fn fragment(@builtin(position) at: vec4f) -> @location(0) vec4f {
  return textureLoad(picture, vec2i(at.xy), 0);
}
`;

/** Shows the mean of all frames, over the background. */
export const SHOW = /* wgsl */ `
${SCREEN}
struct Show { background: vec4f, origin: vec2f, count: f32 };
@group(0) @binding(0) var sum: texture_2d<f32>;
@group(0) @binding(1) var<uniform> show: Show;
@fragment fn fragment(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let mean = textureLoad(sum, vec2i(at.xy - show.origin), 0) / show.count;
  return mean + show.background * (1.0 - mean.a);
}
`;
