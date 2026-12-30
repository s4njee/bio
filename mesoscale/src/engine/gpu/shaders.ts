/** What every shader shares. Views look down -z; depth is even from the near side to the far one. */
const COMMON = /* wgsl */ `
struct Frame {
  rotation: mat3x3f,
  middle: vec3f,        // in the middle of the picture
  away: f32,            // from the viewer to the middle
  half: vec2f,          // half of the picture, in nanometres
  jitter: vec2f,        // part of a pixel, in clip space
  size: vec2f,          // in pixels
  near: f32,
  far: f32,
  front: f32,           // where fading starts and ends
  back: f32,
  outlines: f32,
  shadows: f32,
  background: vec3f,
  style: f32,           // 0 dark, 1 painting, 2 grey, 3 neon, 4 microscope, 5 depth
  time: f32,            // for trembling, in seconds
  ratio: f32,           // pixels of the picture for each of the page
  cut: f32,             // what is farther to the front is left out
  marked: f32,          // the copy with a rim, or -1
  clear: f32,           // the crowd is left out if it is nearer to the viewer than this
  lamp: f32,            // 0 without one, else from 1 (a candle) to 2 (the day)
  focus: f32,           // how far from the viewer a lens is sharp
  round: f32,           // how many frames of this picture there were before
};
@group(0) @binding(0) var<uniform> frame: Frame;

fn toView(p: vec3f) -> vec3f {
  return frame.rotation * (p - frame.middle) - vec3f(0, 0, frame.away);
}
fn toClip(p: vec3f) -> vec4f {
  let w = -p.z / frame.away;
  return vec4f(p.xy / frame.half + frame.jitter * w, 0.5 * w, w);
}
fn toDepth(z: f32) -> f32 {
  return clamp((-z - frame.near) / (frame.far - frame.near), 0.0, 1.0);
}
`;

/** What is behind everything. A lamp lights up some haze there, or a part of the paper. */
const GROUND = /* wgsl */ `
/** The colour of the lamp's light, compared with that of a warm bulb. */
fn tintOf(lamp: f32) -> vec3f {
  let day = lamp - 1.0;
  if (day < 0.15) { return mix(vec3f(1.06, 0.88, 0.66), vec3f(1.0), day / 0.15); }
  return mix(vec3f(1.0), vec3f(0.81, 1.16, 2.1), (day - 0.15) / 0.85);
}
fn groundAt(background: vec3f, at: vec2f, size: vec2f, lamp: f32) -> vec3f {
  if (lamp < 0.5) { return background; }
  let off = (at / size - vec2f(0.3, 0.15)) * vec2f(size.x / size.y, 1.0);
  let far = dot(off, off);
  let tint = tintOf(lamp);
  if (background.g < 0.5) { return background + vec3f(0.16, 0.1, 0.06) * tint * exp(-2.4 * far); }
  return background * pow(tint, vec3f(0.35))
    * mix(vec3f(0.52, 0.44, 0.38), vec3f(1.04, 0.97, 0.84), exp(-1.1 * far));
}
`;

/** Where the lamp is, as the viewer sees it, and how its light falls. */
const LAMP = /* wgsl */ `
fn placeAt(p: vec2f, z: f32) -> vec3f {
  let clip = vec2f(p.x / frame.size.x, 1.0 - p.y / frame.size.y) * 2.0 - 1.0;
  return vec3f(clip * frame.half * z / frame.away, -z);
}
fn pixelAt(place: vec3f) -> vec2f {
  let clip = place.xy / frame.half * frame.away / max(1e-3, -place.z);
  return vec2f(0.5 + 0.5 * clip.x, 0.5 - 0.5 * clip.y) * frame.size;
}
fn toLamp(place: vec3f) -> vec3f {
  let high = 2.0 * frame.half.y;
  return vec3f(-0.55 * high, 0.65 * high, 0.75 * high - frame.away) - place;
}
`;

/** Yellow near by, red in the middle and blue far away, over as much as the picture is deep. */
const FAR = /* wgsl */ `
fn byDepth(z: f32) -> vec3f {
  let deep = (frame.back - frame.front) / 1.45;
  let middle = frame.front + 0.3 * deep;
  let high = 2.0 * frame.half.y;
  let near = max(middle - 0.8 * deep, frame.away - 0.4 * high);
  let far = max(near + 1.0, min(middle + deep, frame.away + 0.9 * high));
  let t = clamp((z - near) / (far - near), 0.0, 1.0);
  let half = vec3f(0.93, 0.32, 0.38);
  return select(
    mix(half, vec3f(0.2, 0.28, 0.72), (t - 0.45) / 0.55),
    mix(vec3f(1.0, 0.88, 0.42), half, t / 0.45),
    t < 0.45);
}
`;

/** What is seen through all others is drawn at a hundredth of its depth. This gives the real one. */
const REAL = /* wgsl */ `
fn realDepth(depth: f32) -> f32 { return select(depth, depth * 100.0, depth < 0.01); }
`;

/**
 * The balls. With `early`, the card is told that no part of a ball is nearer than its front, so it
 * can leave out what is hidden without working it out. Not every browser knows how to say that.
 */
export const bodies = (early: boolean) => /* wgsl */ `
${COMMON}
${FAR}
struct Group {
  bead: u32,            // its first ball, and how many it has
  beads: u32,
  place: u32,           // its first copy
  faint: u32,
  joined: u32,          // 0, or the number that all copies share
  byBead: u32,
  tremble: f32,
  flags: u32,           // 1 if it belongs to the crowd, 2 if a marked copy is seen through all, 4 if every one is
  colors: array<vec4f, 16>,  // the last number is 1 if it keeps them in every style
};
@group(0) @binding(1) var<storage, read> beads: array<vec4f>;   // w is the radius plus 100 for each part
@group(0) @binding(2) var<storage, read> places: array<vec4f>;  // two for each copy
@group(1) @binding(0) var<uniform> own: Group;

struct Out {
  @builtin(position) clip: vec4f,
  @location(0) place: vec3f,
  @location(1) @interpolate(flat) ball: vec4f,
  @location(2) @interpolate(flat) color: vec3f,
  @location(3) @interpolate(flat) id: u32,
};
/** In front of all others, but still in order among themselves. */
fn inFront(marked: bool) -> f32 {
  return select(1.0, 0.01, (own.flags & 4u) != 0u || (marked && (own.flags & 2u) != 0u));
}
fn turned(q: vec4f, v: vec3f) -> vec3f {
  let t = 2.0 * cross(q.xyz, v);
  return v + q.w * t + cross(q.xyz, t);
}
@vertex fn vertex(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> Out {
  let copy = own.place + n / own.beads;
  let bead = beads[own.bead + n % own.beads];
  let at = places[2u * copy];
  let part = u32(bead.w / 100.0);
  let radius = (bead.w - 100.0 * f32(part)) * at.w;
  let phase = vec3f(f32(copy % 977u) * 1.7, f32(copy % 613u) * 2.3, f32(copy % 401u) * 3.1);
  let shake = own.tremble * (sin(frame.time * vec3f(5.1, 6.3, 5.7) + phase)
    + 0.6 * sin(frame.time * vec3f(11.9, 9.7, 13.1) + 2.0 * phase)) * 0.6;
  let world = at.xyz + turned(places[2u * copy + 1u], bead.xyz * at.w) + shake;
  let depth = select(at.z, world.z, own.byBead == 1u);
  var out: Out;
  let nearer = dot(vec3f(frame.rotation[0].z, frame.rotation[1].z, frame.rotation[2].z), at.xyz - frame.middle);
  if (radius <= 0.0 || depth > frame.cut || ((own.flags & 1u) == 1u && nearer > frame.clear && abs(f32(copy) - frame.marked) > 0.5)) {
    out.clip = vec4f(2, 2, 2, 1);
    return out;
  }
  let corner = vec2f(f32(i & 1u), f32(i >> 1u)) * 2.0 - 1.0;
  let centre = toView(world);
  // A square that faces the viewer and hides the whole ball.
  let far = length(centre);
  let ahead = centre / far;
  let right = normalize(cross(ahead, vec3f(0, 1, 0)));
  let up = cross(right, ahead);
  let wide = radius / sqrt(max(0.05, 1.0 - (radius * radius) / (far * far)));
  let place = centre + (right * corner.x + up * corner.y) * wide;
  out.clip = toClip(place);
  out.place = place;
  out.ball = vec4f(centre, radius);
  out.color = own.colors[part].rgb;
  out.id = select(copy + 1024u, own.joined, own.joined > 0u);
  let marked = abs(f32(out.id) - 1024.0 - frame.marked) < 0.5;
  // The depth of its front, or a hair nearer.
  out.clip.z = out.clip.w * max(0.0, toDepth(centre.z + radius) - 1e-5) * inFront(marked);
  return out;
}

struct Surface {
  @location(0) color: vec4f,
  @location(1) normal: vec4f,
  @location(2) id: u32,
  @builtin(frag_depth${early ? ', greater' : ''}) depth: f32,
};
@fragment fn fragment(in: Out) -> Surface {
  let ray = normalize(in.place);
  let along = dot(in.ball.xyz, ray);
  let rel = ray * along - in.ball.xyz;
  let inside = in.ball.w * in.ball.w - dot(rel, rel);
  if (inside < 0.0) { discard; }
  let place = ray * (along - sqrt(inside));
  let normal = (place - in.ball.xyz) / in.ball.w;
  let key = normalize(vec3f(-0.45, 0.65, 0.75));
  let day = dot(normal, key);
  var color = in.color;
  let faint = own.faint == 1u && abs(f32(in.id) - 1024.0 - frame.marked) > 0.5;
  if (frame.style < 0.5) {
    let shine = pow(max(dot(reflect(ray, normal), key), 0.0), 30.0);
    let fill = max(dot(normal, normalize(vec3f(0.6, -0.5, 0.4))), 0.0);
    if (faint) { color = vec3f(0.125, 0.122, 0.118); }
    color = color * (0.42 + 0.62 * pow(max(day, 0.0), 0.8) + 0.1 * fill)
      + select(0.07, 0.0, faint) * shine;
  } else if (frame.style < 1.5) {
    if (faint) { color = mix(vec3f(0.8, 0.77, 0.72), frame.background, 0.55); }
    color *= mix(0.84, 1.03, smoothstep(-0.03, 0.03, day));
  } else if (frame.style < 2.5) {
    if (faint) { color = vec3f(0.86); }
    color *= 0.72 + 0.34 * max(day, 0.0);
  } else if (frame.style > 3.5) {
    let edge = 1.0 + dot(normal, ray);
    if (frame.style < 4.5) {
      // Electrons get out most easily at the edges.
      if (faint) { color = vec3f(0.22); }
      color *= 0.55 + 0.4 * max(day, 0.0) + 0.95 * pow(edge, 1.7);
    } else {
      if (own.colors[0].w < 0.5) { color = byDepth(-place.z) * select(1.0, 0.2, faint); }
      color *= 0.55 + 0.5 * max(day, 0.0);
    }
  } else {
    if (faint) { color = vec3f(0.03, 0.045, 0.07); }
    let edge = 1.0 + dot(normal, ray);
    color *= 0.5 + 0.35 * max(day, 0.0) + 0.75 * edge * edge;
  }
  let marked = abs(f32(in.id) - 1024.0 - frame.marked) < 0.5;
  if (marked) {
    color = mix(color, vec3f(1.0, 0.97, 0.85), 0.25 + 0.75 * smoothstep(0.45, 0.8, 1.0 + dot(normal, ray)));
  }
  return Surface(vec4f(color, 1), vec4f(normal * 0.5 + 0.5, 1), in.id, toDepth(place.z) * inFront(marked));
}
`;

const SCREEN = /* wgsl */ `
@vertex fn vertex(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0, 0, 1);
}
`;

const DEPTHS = /* wgsl */ `
@group(1) @binding(0) var normals: texture_2d<f32>;
@group(1) @binding(1) var depths: texture_depth_2d;
fn inside(p: vec2i) -> vec2i { return clamp(p, vec2i(0), vec2i(frame.size) - 1); }
fn depthAt(p: vec2i) -> f32 { return textureLoad(depths, inside(p), 0); }
fn zAt(depth: f32) -> f32 { return frame.near + depth * (frame.far - frame.near); }
/** Pixels for each nanometre at a depth. */
fn scaleAt(z: f32) -> f32 { return 0.5 * frame.size.y / frame.half.y * frame.away / max(z, 1e-3); }
`;

/**
 * How much of the light from around is kept off by what is near, and how much of the lamp's.
 * Sixteen turns, blurred away later.
 */
export const SHADE = /* wgsl */ `
${COMMON}
${SCREEN}
${DEPTHS}
${REAL}
${LAMP}
/** Goes a part of the way to the lamp, and looks for something in between. */
fn litAt(p: vec2f, z: f32, normal: vec3f, start: f32) -> f32 {
  let high = 2.0 * frame.half.y;
  let from_ = placeAt(p, z) + normal * 0.004 * high;
  let way = normalize(toLamp(from_)) * 0.2 * high;
  for (var i = 0; i < 14; i++) {
    let t = (f32(i) + start) / 14.0;
    let place = from_ + way * t * t;
    let behind = -place.z - zAt(realDepth(depthAt(vec2i(pixelAt(place)))));
    if (behind > 0.003 * high && behind < 0.12 * high) { return smoothstep(0.6, 1.0, t); }
  }
  return 1.0;
}
@fragment fn fragment(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let p = vec2i(at.xy);
  let depth = depthAt(p);
  if (depth >= 1.0 || (frame.shadows < 0.5 && frame.lamp < 0.5)) { return vec4f(1); }
  let z = zAt(depth);
  let normal = textureLoad(normals, p, 0).xyz * 2.0 - 1.0;
  let scale = scaleAt(z);
  let order = array<f32, 16>(0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  let start = order[(p.x & 3) + 4 * (p.y & 3)] / 16.0;
  var lit = 1.0;
  if (frame.lamp > 0.5) { lit = litAt(at.xy, zAt(realDepth(depth)), normal, start); }
  if (frame.shadows < 0.5) { return vec4f(1, lit, 1, 1); }
  let turn = start * 6.2831853;
  // Never wider than a part of the picture, or it would get slow close by.
  let reach = min(6.5, 0.09 * frame.size.y / scale);
  var hidden = 0.0;
  for (var i = 0; i < 12; i++) {
    let r = sqrt((f32(i) + 0.5) / 12.0);
    let angle = turn + f32(i) * 2.3999632;
    let step = vec2f(cos(angle), sin(angle)) * r * r * reach;
    let other = depthAt(p + vec2i(vec2f(step.x, -step.y) * scale));
    if (other >= 1.0) { continue; }
    let to = vec3f(step, z - zAt(other));
    let far = length(to);
    hidden += max(0.0, dot(normal, to / max(far, 1e-3)) - 0.1) * smoothstep(2.4 * reach, 0.3 * reach, far);
  }
  return vec4f(clamp(1.0 - 1.75 * hidden / 12.0, 0.0, 1.0), lit, 1, 1);
}
`;

/** Puts it together: corners get darker, edges get ink, and far things fade. */
export const COMPOSE = /* wgsl */ `
${COMMON}
${SCREEN}
${DEPTHS}
${GROUND}
${REAL}
${LAMP}
@group(1) @binding(2) var colors: texture_2d<f32>;
@group(1) @binding(3) var ids: texture_2d<u32>;
@group(1) @binding(4) var shades: texture_2d<f32>;
@fragment fn fragment(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let p = vec2i(at.xy);
  let depth = depthAt(p);
  let empty = depth >= 1.0;
  let z = zAt(depth);
  let id = textureLoad(ids, p, 0).r;
  let scale = scaleAt(z);
  let dark = frame.style < 0.5 || frame.style > 2.5;
  let ground = groundAt(frame.background, at.xy, frame.size, frame.lamp);
  var color = textureLoad(colors, p, 0).rgb;

  // Ink: strong between molecules, light where one has a crease or a step.
  var between = 0.0;
  var within = 0.0;
  if (frame.outlines > 0.5) {
    let normal = textureLoad(normals, p, 0).xyz * 2.0 - 1.0;
    let w = max(1, i32(round(frame.ratio * 0.8)));
    for (var i = 0; i < 4; i++) {
      let q = inside(p + array<vec2i, 4>(vec2i(1, 0), vec2i(-1, 0), vec2i(0, 1), vec2i(0, -1))[i] * w);
      let other = depthAt(q);
      if (textureLoad(ids, q, 0).r != id) {
        // Only on what is behind, so that what is in front keeps its size.
        if (other < depth) { between = 1.0; }
      } else if (!empty) {
        within = max(within, smoothstep(0.5, 1.6, z - zAt(other)));
        let n = textureLoad(normals, q, 0).xyz * 2.0 - 1.0;
        within = max(within, 0.6 * smoothstep(0.55, 1.1, 1.0 - dot(n, normal)));
      }
    }
    // Far away, lines would be all that is left of small things.
    let room = smoothstep(1.0, 5.0, scale / frame.ratio);
    between *= mix(0.35, 1.0, room);
    within *= room;
  }

  if (empty) {
    // On paper, ink also goes around what lies on the edge.
    if (!dark && between > 0.0) { return vec4f(vec3f(0.1, 0.085, 0.07) * 0.85, 0.85) * between; }
    return vec4f(0);
  }
  if (frame.shadows > 0.5 || frame.lamp > 0.5) {
    var sum = vec2f(0);
    var count = 0.0;
    for (var y = -2; y < 2; y++) {
      for (var x = -2; x < 2; x++) {
        let q = inside(p + vec2i(x, y));
        if (abs(zAt(depthAt(q)) - z) > 1.5) { continue; }
        sum += textureLoad(shades, q, 0).rg;
        count += 1.0;
      }
    }
    let shade = sum / max(count, 1.0);
    color *= select(mix(0.62, 1.0, shade.r), mix(0.2, 1.0, shade.r), dark);
    if (frame.lamp > 0.5) {
      let normal = textureLoad(normals, p, 0).xyz * 2.0 - 1.0;
      let way = toLamp(placeAt(at.xy, zAt(realDepth(depth))));
      let far = length(way) / (2.0 * frame.half.y);
      let falls = max(0.0, 0.15 + 0.85 * dot(normal, normalize(way))) * shade.g / (0.35 + 0.65 * far * far);
      // Warm where it falls, and a little cool light from behind on the other side.
      let tint = tintOf(frame.lamp);
      color *= select(vec3f(0.5, 0.44, 0.42), vec3f(0.24, 0.2, 0.23), dark) * pow(tint, vec3f(0.35))
        + select(vec3f(0.78, 0.6, 0.36), vec3f(1.75, 1.22, 0.7), dark) * tint * falls
        + vec3f(0.1, 0.15, 0.28) * max(0.0, dot(normal, vec3f(0.8, -0.35, -0.2)));
    }
  }
  let ink = select(vec3f(0.1, 0.085, 0.07), color * 0.12, dark);
  color = mix(color, ink, max(between * select(0.85, 0.9, dark), within * select(0.42, 0.5, dark)));
  let t = clamp((z - frame.front) / max(1e-3, frame.back - frame.front), 0.0, 1.0);
  return vec4f(mix(color, ground, t * select(0.62, 0.8, dark)), 1);
}
`;

/** How blurred something is through the lens. */
const BLUR = /* wgsl */ `
fn zAt(p: vec2i) -> f32 {
  return frame.near + realDepth(textureLoad(depths, p, 0)) * (frame.far - frame.near);
}
/** From 0 to 1. A little nearer or farther is still sharp. */
fn blurAt(z: f32) -> f32 {
  let off = max(0.0, abs(z - frame.focus) - 0.09 * frame.half.y);
  return clamp(3.6 * off / z, 0.0, 1.0);
}
`;

/** Blurs what is nearer or farther than what is sharp, as a camera does that is close to something. */
export const LENS = /* wgsl */ `
${COMMON}
${SCREEN}
${REAL}
@group(1) @binding(0) var picture: texture_2d<f32>;
@group(1) @binding(1) var depths: texture_depth_2d;
const TAPS = 40;
${BLUR}
@fragment fn fragment(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let p = vec2i(at.xy);
  let last = vec2i(frame.size) - 1;
  let z = zAt(p);
  let here = blurAt(z);
  let widest = 0.013 * frame.size.y;
  let turn = 6.2831853 * fract(52.9829189 * fract(dot(at.xy, vec2f(0.06711056, 0.00583715)))
    + 0.618034 * frame.round);
  var sum = textureLoad(picture, p, 0);
  var all = 1.0;
  for (var i = 1; i <= TAPS; i++) {
    let part = sqrt(f32(i) / f32(TAPS));
    let angle = f32(i) * 2.3999632 + turn;
    let q = clamp(p + vec2i(round(part * widest * vec2f(cos(angle), sin(angle)))), vec2i(0), last);
    let other = zAt(q);
    var there = blurAt(other);
    // What is behind can't spread over what is sharp in front of it.
    if (other > z) { there = min(there, here); }
    let weight = smoothstep(part - 0.15, part + 0.1, there);
    sum += textureLoad(picture, q, 0) * weight;
    all += weight;
  }
  return sum / all;
}
`;

/**
 * The same with half the pixels each way and half the looks around, for while things move. Beside
 * the picture it gives how much of it was spread here by what is nearer.
 */
export const LENS_FAST = /* wgsl */ `
${COMMON}
${SCREEN}
${REAL}
@group(1) @binding(0) var picture: texture_2d<f32>;
@group(1) @binding(1) var depths: texture_depth_2d;
const TAPS = 20;
${BLUR}
struct Soft {
  @location(0) picture: vec4f,
  @location(1) spread: f32,
};
@fragment fn fragment(@builtin(position) at: vec4f) -> Soft {
  let last = vec2i(frame.size) - 1;
  let p = min(vec2i(at.xy * 2.0), last);
  let z = zAt(p);
  let here = blurAt(z);
  let widest = 0.013 * frame.size.y;
  let turn = 6.2831853 * fract(52.9829189 * fract(dot(at.xy, vec2f(0.06711056, 0.00583715))));
  var sum = textureLoad(picture, p, 0);
  var all = 1.0;
  var nearer = 0.0;
  for (var i = 1; i <= TAPS; i++) {
    let part = sqrt(f32(i) / f32(TAPS));
    let angle = f32(i) * 2.3999632 + turn;
    let q = clamp(p + vec2i(round(part * widest * vec2f(cos(angle), sin(angle)))), vec2i(0), last);
    let other = zAt(q);
    var there = blurAt(other);
    if (other > z) { there = min(there, here); }
    let weight = smoothstep(part - 0.15, part + 0.1, there);
    if (weight <= 0.0) { continue; }
    sum += textureLoad(picture, q, 0) * weight;
    all += weight;
    if (blurAt(other) > here + 0.05) { nearer += weight; }
  }
  return Soft(sum / all, min(1.0, 2.0 * nearer / all));
}
`;

/** Puts the blurred picture over the sharp one, wherever something is blurred. */
export const FOCUS = /* wgsl */ `
${COMMON}
${SCREEN}
${REAL}
@group(1) @binding(0) var picture: texture_2d<f32>;
@group(1) @binding(1) var depths: texture_depth_2d;
@group(1) @binding(2) var soft: texture_2d<f32>;
@group(1) @binding(3) var spread: texture_2d<f32>;
@group(1) @binding(4) var smooth_: sampler;
${BLUR}
@fragment fn fragment(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let p = vec2i(at.xy);
  let uv = at.xy / (2.0 * vec2f(textureDimensions(soft)));
  let pixels = blurAt(zAt(p)) * 0.013 * frame.size.y;
  let much = max(smoothstep(0.3, 1.6, pixels), textureSampleLevel(spread, smooth_, uv, 0.0).r);
  let sharp = textureLoad(picture, p, 0);
  if (much <= 0.0) { return sharp; }
  return mix(sharp, textureSampleLevel(soft, smooth_, uv, 0.0), much);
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

/** Shows the mean of all frames, over the background, on paper if there is any. */
export const SHOW = /* wgsl */ `
${SCREEN}
${GROUND}
struct Show {
  background: vec4f,
  size: vec2f,
  count: f32,
  paper: f32,           // pixels for each of the page, or 0 without paper
  noise: f32,           // the same, for the noise of a microscope
  lamp: f32,
};
@group(0) @binding(0) var sum: texture_2d<f32>;
@group(0) @binding(1) var<uniform> show: Show;
@group(0) @binding(2) var smooth_: sampler;
fn hash(p: vec2f) -> f32 {
  var q = fract(p * vec2f(0.1031, 0.1030));
  q += dot(q, q.yx + 33.33);
  return fract((q.x + q.y) * q.x);
}
fn noise(p: vec2f) -> f32 {
  let i = floor(p);
  var f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2f(1, 0)), f.x), mix(hash(i + vec2f(0, 1)), hash(i + vec2f(1, 1)), f.x), f.y);
}
@fragment fn fragment(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let mean = textureSampleLevel(sum, smooth_, at.xy / show.size, 0.0) / show.count;
  let ground = groundAt(show.background.rgb, at.xy, show.size, show.lamp);
  var color = mean + vec4f(ground, 1) * (1.0 - mean.a);
  if (show.noise > 0.0) {
    let p = at.xy / show.noise;
    let grain = noise(p / 0.9) * 0.6 + noise(p / 1.9 + 40.0) * 0.4 - 0.5;
    color = vec4f(color.rgb + grain * 0.13, color.a);
  }
  if (show.paper > 0.0) {
    // The same paper at any size of the picture.
    let p = at.xy / show.paper;
    let paper = noise(p / 2.6) * 0.5 + noise(p / 1.2) * 0.3 + noise(p / 14.0) * 0.35 - 0.575;
    color = vec4f(color.rgb + paper * 0.06, color.a);
  }
  return color;
}
`;
