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
  style: f32,           // 0 dark, 1 painting, 2 grey, 3 neon
  time: f32,            // for trembling, in seconds
  ratio: f32,           // pixels of the picture for each of the page
  cut: f32,             // what is farther to the front is left out
  marked: f32,          // the copy with a rim, or -1
  clear: f32,           // the crowd is left out if it is nearer to the viewer than this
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

export const BODIES = /* wgsl */ `
${COMMON}
struct Group {
  bead: u32,            // its first ball, and how many it has
  beads: u32,
  place: u32,           // its first copy
  faint: u32,
  joined: u32,          // 0, or the number that all copies share
  byBead: u32,
  tremble: f32,
  flags: u32,           // 1 if it belongs to the crowd, 2 if a marked copy is seen through all, 4 if every one is
  colors: array<vec4f, 16>,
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
  return out;
}

struct Surface {
  @location(0) color: vec4f,
  @location(1) normal: vec4f,
  @location(2) id: u32,
  @builtin(frag_depth) depth: f32,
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
  } else {
    if (faint) { color = vec3f(0.03, 0.045, 0.07); }
    let edge = 1.0 + dot(normal, ray);
    color *= 0.5 + 0.35 * max(day, 0.0) + 0.75 * edge * edge;
  }
  let marked = abs(f32(in.id) - 1024.0 - frame.marked) < 0.5;
  if (marked) {
    color = mix(color, vec3f(1.0, 0.97, 0.85), 0.25 + 0.75 * smoothstep(0.45, 0.8, 1.0 + dot(normal, ray)));
  }
  return Surface(vec4f(color, 1), vec4f(normal * 0.5 + 0.5, 1), in.id,
    // In front of all others, but still in order among themselves.
    toDepth(place.z) * select(1.0, 0.01, (own.flags & 4u) != 0u || (marked && (own.flags & 2u) != 0u)));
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

/** How much of the light from around is kept off by what is near. Sixteen turns, blurred away later. */
export const SHADE = /* wgsl */ `
${COMMON}
${SCREEN}
${DEPTHS}
@fragment fn fragment(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let p = vec2i(at.xy);
  let depth = depthAt(p);
  if (depth >= 1.0 || frame.shadows < 0.5) { return vec4f(1); }
  let z = zAt(depth);
  let normal = textureLoad(normals, p, 0).xyz * 2.0 - 1.0;
  let scale = scaleAt(z);
  let order = array<f32, 16>(0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  let turn = order[(p.x & 3) + 4 * (p.y & 3)] / 16.0 * 6.2831853;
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
  return vec4f(clamp(1.0 - 1.75 * hidden / 12.0, 0.0, 1.0));
}
`;

/** Puts it together: corners get darker, edges get ink, and far things fade. */
export const COMPOSE = /* wgsl */ `
${COMMON}
${SCREEN}
${DEPTHS}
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
  if (frame.shadows > 0.5) {
    var sum = 0.0;
    var count = 0.0;
    for (var y = -2; y < 2; y++) {
      for (var x = -2; x < 2; x++) {
        let q = inside(p + vec2i(x, y));
        if (abs(zAt(depthAt(q)) - z) > 1.5) { continue; }
        sum += textureLoad(shades, q, 0).r;
        count += 1.0;
      }
    }
    let shade = sum / max(count, 1.0);
    color *= select(mix(0.62, 1.0, shade), mix(0.2, 1.0, shade), dark);
  }
  let ink = select(vec3f(0.1, 0.085, 0.07), color * 0.12, dark);
  color = mix(color, ink, max(between * select(0.85, 0.9, dark), within * select(0.42, 0.5, dark)));
  let t = clamp((z - frame.front) / max(1e-3, frame.back - frame.front), 0.0, 1.0);
  return vec4f(mix(color, frame.background, t * select(0.62, 0.8, dark)), 1);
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
struct Show { background: vec4f, size: vec2f, count: f32, grain: f32 };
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
  var color = mean + show.background * (1.0 - mean.a);
  if (show.grain > 0.0) {
    // The same paper at any size of the picture.
    let p = at.xy / show.grain;
    let paper = noise(p / 2.6) * 0.5 + noise(p / 1.2) * 0.3 + noise(p / 14.0) * 0.35 - 0.575;
    color = vec4f(color.rgb + paper * 0.06, color.a);
  }
  return color;
}
`;
