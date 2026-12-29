/**
 * The same step as `World` takes, written for a graphics card: every molecule is moved at once
 * instead of one after another. What differs is written down in `card-sim.ts`.
 */

/** Displacements are added up as whole numbers, this many to the nanometre. */
export const SCALE = 10_000;

/** Molecules in a workgroup. */
export const GROUP = 64;

export const KERNELS = /* wgsl */ `
struct Setup {
  box: vec3f,
  dt: f32,
  cells: vec3u,
  capacity: u32,
  wraps: vec3u,
  count: u32,
  bounce: f32,
  largestSolid: f32,
  seed: u32,
  members: u32,
  /** Which of the sets of samples a gathering writes to. */
  gatherAt: u32,
};

/** What a molecule is, besides where it is. A radius of zero means it is left out. */
struct Mol {
  radius: f32,
  mobility: f32,
  speed: f32,
  spin: f32,
  /** The room it is kept in: zero for none, else one more than the room's number. */
  field: f32,
  /** Where it goes among the places that are drawn. */
  slot: f32,
  spare0: f32,
  spare1: f32,
};

@group(0) @binding(0) var<uniform> setup: Setup;
@group(0) @binding(1) var<storage, read_write> pos: array<vec4f>;
@group(0) @binding(2) var<storage, read> mols: array<Mol>;
@group(0) @binding(3) var<storage, read_write> turns: array<vec4f>;
@group(0) @binding(4) var<storage, read_write> counts: array<atomic<u32>>;
@group(0) @binding(5) var<storage, read_write> items: array<u32>;
@group(0) @binding(6) var<storage, read_write> acc: array<atomic<i32>>;
@group(0) @binding(7) var<storage, read> solids: array<vec4f>;
@group(0) @binding(8) var<storage, read> solidGrid: array<u32>;
@group(0) @binding(9) var<storage, read> fields: array<f32>;
@group(0) @binding(10) var<storage, read_write> places: array<vec4f>;
@group(0) @binding(11) var<storage, read_write> around: array<vec4i>;
@group(0) @binding(12) var<storage, read_write> samples: array<vec4f>;
@group(0) @binding(13) var<storage, read> members: array<u32>;

const SCALE = ${SCALE}.0;
/** Molecules that would stick out of a side that wraps round get smaller there, over this length. */
const SHRINK = 0.4;

fn cellCount() -> u32 { return setup.cells.x * setup.cells.y * setup.cells.z; }

fn wrapTo(i: i32, n: i32) -> i32 { return ((i % n) + n) % n; }
fn clampTo(i: i32, n: i32) -> i32 { return max(0, min(n - 1, i)); }

/** Which cells are within reach along one side, as the processor counts them. */
fn span(at: f32, reach: f32, size: f32, cells: i32, wraps: bool) -> vec2i {
  let low = i32(floor(((at - reach) / size + 0.5) * f32(cells)));
  let high = i32(floor(((at + reach) / size + 0.5) * f32(cells)));
  if (!wraps) { return vec2i(clampTo(low, cells), clampTo(high, cells)); }
  if (high - low >= cells) { return vec2i(0, cells - 1); }
  return vec2i(low, high);
}

fn cellOf(p: vec3f) -> u32 {
  let cells = vec3i(setup.cells);
  let c = vec3i(floor((p / setup.box + 0.5) * vec3f(setup.cells)));
  var out = vec3i(0, 0, 0);
  for (var k = 0; k < 3; k++) {
    out[k] = select(clampTo(c[k], cells[k]), wrapTo(c[k], cells[k]), setup.wraps[k] != 0u);
  }
  return u32(out.x + cells.x * (out.y + cells.y * out.z));
}

/** The shortest way from one place to another, round the sides that wrap. */
fn apart(d: vec3f) -> vec3f {
  var out = d;
  for (var k = 0; k < 3; k++) {
    if (setup.wraps[k] != 0u) { out[k] -= setup.box[k] * round(out[k] / setup.box[k]); }
  }
  return out;
}

// ── Chance ─────────────────────────────────────────────────────────────────

fn pcg(state: u32) -> u32 {
  let s = state * 747796405u + 2891336453u;
  let word = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (word >> 22u) ^ word;
}

var<private> rng: u32;

fn seedFrom(i: u32) { rng = pcg(i * 2654435761u + setup.seed * 40503u + 1u); }

fn chance() -> f32 {
  rng = pcg(rng);
  return f32(rng) * 2.3283064365386963e-10;
}

/** Two numbers with a mean of 0 and a variance of 1 (Marsaglia's polar method, as on the processor). */
fn bell2() -> vec2f {
  for (var k = 0; k < 16; k++) {
    let u = 2.0 * chance() - 1.0;
    let v = 2.0 * chance() - 1.0;
    let s = u * u + v * v;
    if (s < 1.0 && s > 0.0) { return vec2f(u, v) * sqrt(-2.0 * log(s) / s); }
  }
  return vec2f(0.0, 0.0);
}

// ── Rooms ──────────────────────────────────────────────────────────────────

/** How far inside its room a place is, read across the grid the room was put on. */
fn roomAt(field: u32, p: vec3f) -> f32 {
  let head = 8u * field;
  let dims = vec3u(u32(fields[head]), u32(fields[head + 1u]), u32(fields[head + 2u]));
  let size = vec3f(fields[head + 3u], fields[head + 4u], fields[head + 5u]);
  let start = u32(fields[head + 6u]);
  var first = vec3u(0u, 0u, 0u);
  var part = vec3f(0.0, 0.0, 0.0);
  for (var k = 0u; k < 3u; k++) {
    if (dims[k] <= 1u) { continue; }
    let along = (p[k] + size[k] * 0.5) * f32(dims[k] - 1u) / size[k];
    let low = clamp(floor(along), 0.0, f32(dims[k] - 2u));
    first[k] = u32(low);
    part[k] = clamp(along - low, 0.0, 1.0);
  }
  let row = dims.x;
  let layer = dims.x * dims.y;
  let next = vec3u(
    select(0u, 1u, dims.x > 1u),
    select(0u, row, dims.y > 1u),
    select(0u, layer, dims.z > 1u),
  );
  let base = start + first.x * select(0u, 1u, dims.x > 1u)
    + first.y * select(0u, row, dims.y > 1u)
    + first.z * select(0u, layer, dims.z > 1u);
  let c000 = fields[base];
  let c100 = fields[base + next.x];
  let c010 = fields[base + next.y];
  let c110 = fields[base + next.x + next.y];
  let c001 = fields[base + next.z];
  let c101 = fields[base + next.x + next.z];
  let c011 = fields[base + next.y + next.z];
  let c111 = fields[base + next.x + next.y + next.z];
  let e00 = mix(c000, c100, part.x);
  let e10 = mix(c010, c110, part.x);
  let e01 = mix(c001, c101, part.x);
  let e11 = mix(c011, c111, part.x);
  return mix(mix(e00, e10, part.y), mix(e01, e11, part.y), part.z);
}

/** How far the nearest wall is, of the room or of the box. */
fn wallAt(field: f32, p: vec3f) -> f32 {
  var inside = 1.0e9;
  if (field > 0.5) { inside = roomAt(u32(field) - 1u, p); }
  for (var k = 0; k < 3; k++) {
    if (setup.wraps[k] == 0u) { inside = min(inside, setup.box[k] * 0.5 - abs(p[k])); }
  }
  return inside;
}

/** Away from the walls, straight. */
fn keepIn(field: f32, radius: f32, start: vec3f) -> vec3f {
  var p = start;
  for (var k = 0; k < 3; k++) {
    let inside = wallAt(field, p);
    if (inside >= radius) { break; }
    let e = 0.01;
    let g = vec3f(
      wallAt(field, p + vec3f(e, 0.0, 0.0)) - wallAt(field, p - vec3f(e, 0.0, 0.0)),
      wallAt(field, p + vec3f(0.0, e, 0.0)) - wallAt(field, p - vec3f(0.0, e, 0.0)),
      wallAt(field, p + vec3f(0.0, 0.0, e)) - wallAt(field, p - vec3f(0.0, 0.0, e)),
    );
    let size = length(g);
    if (size < 1.0e-9) { break; }
    p += g * (select(1.0, setup.bounce, k == 0) * (radius - inside) / size);
  }
  return p;
}

// ── The step ───────────────────────────────────────────────────────────────

@compute @workgroup_size(${GROUP})
fn clear(@builtin(global_invocation_id) id: vec3u) {
  if (id.x > cellCount()) { return; }
  atomicStore(&counts[id.x], 0u);
}

/** Each molecule moves and turns at random, then joins the cell it is in. */
@compute @workgroup_size(${GROUP})
fn kick(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= setup.count) { return; }
  let m = mols[i];
  if (m.radius <= 0.0) { return; }
  var p = pos[i].xyz;
  let root = sqrt(setup.dt);
  seedFrom(i);
  let far = m.speed * root;
  let first = bell2();
  let second = bell2();
  p += far * vec3f(first.x, first.y, second.x);
  // A small turn about a random axis.
  let half = 0.5 * m.spin * root;
  let third = bell2();
  let w = half * vec3f(second.y, third.x, third.y);
  let q = turns[i];
  let next = vec4f(
    q.x + w.x * q.w + w.y * q.z - w.z * q.y,
    q.y + w.y * q.w + w.z * q.x - w.x * q.z,
    q.z + w.z * q.w + w.x * q.y - w.y * q.x,
    q.w - w.x * q.x - w.y * q.y - w.z * q.z,
  );
  turns[i] = normalize(next);
  pos[i] = vec4f(p, 0.0);
  let cell = cellOf(p);
  let n = atomicAdd(&counts[cell], 1u);
  if (n < setup.capacity) { items[cell * setup.capacity + n] = i; }
  else { atomicAdd(&counts[cellCount()], 1u); }
}

/** Only to fill the cells again, without any time passing. */
@compute @workgroup_size(${GROUP})
fn join(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= setup.count) { return; }
  if (mols[i].radius <= 0.0) { return; }
  let cell = cellOf(pos[i].xyz);
  let n = atomicAdd(&counts[cell], 1u);
  if (n < setup.capacity) { items[cell * setup.capacity + n] = i; }
  else { atomicAdd(&counts[cellCount()], 1u); }
}

fn addTo(i: u32, by: vec3f) {
  atomicAdd(&acc[3u * i], i32(round(by.x * SCALE)));
  atomicAdd(&acc[3u * i + 1u], i32(round(by.y * SCALE)));
  atomicAdd(&acc[3u * i + 2u], i32(round(by.z * SCALE)));
}

/** How far apart everything that overlaps has to move. Each pair is found from its larger one. */
@compute @workgroup_size(${GROUP})
fn push(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= setup.count) { return; }
  let m = mols[i];
  let ri = m.radius;
  if (ri <= 0.0) { return; }
  let here = pos[i].xyz;
  let reach = max(2.0 * ri, ri + setup.largestSolid);
  let cells = vec3i(setup.cells);
  let sx = span(here.x, reach, setup.box.x, cells.x, setup.wraps.x != 0u);
  let sy = span(here.y, reach, setup.box.y, cells.y, setup.wraps.y != 0u);
  let sz = span(here.z, reach, setup.box.z, cells.z, setup.wraps.z != 0u);
  let solidsAt = cellCount() + 1u;
  for (var cz = sz.x; cz <= sz.y; cz++) {
    for (var cy = sy.x; cy <= sy.y; cy++) {
      for (var cx = sx.x; cx <= sx.y; cx++) {
        let cell = u32(wrapTo(cx, cells.x) + cells.x * (wrapTo(cy, cells.y) + cells.y * wrapTo(cz, cells.z)));
        let n = min(atomicLoad(&counts[cell]), setup.capacity);
        for (var t = 0u; t < n; t++) {
          let j = items[cell * setup.capacity + t];
          let other = mols[j];
          let rj = other.radius;
          if (rj > ri || (rj == ri && j >= i)) { continue; }
          let d = apart(here - pos[j].xyz);
          let touch = ri + rj;
          let far2 = dot(d, d);
          if (far2 >= touch * touch || far2 < 1.0e-12) { continue; }
          let far = sqrt(far2);
          let part = m.mobility / (m.mobility + other.mobility);
          let by = d * (setup.bounce * (touch - far) / far);
          addTo(i, by * part);
          addTo(j, -by * (1.0 - part));
        }
        let begins = solidGrid[cell];
        let ends = solidGrid[cell + 1u];
        for (var t = begins; t < ends; t++) {
          let ball = solids[solidGrid[solidsAt + t]];
          let d = apart(here - ball.xyz);
          let touch = ri + ball.w;
          let far2 = dot(d, d);
          if (far2 >= touch * touch || far2 < 1.0e-12) { continue; }
          let far = sqrt(far2);
          addTo(i, d * (setup.bounce * (touch - far) / far));
        }
      }
    }
  }
}

/** Moves each molecule as far as the pushes add up to, keeps it in its room, and draws it. */
@compute @workgroup_size(${GROUP})
fn apply(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= setup.count) { return; }
  let m = mols[i];
  let slot = u32(m.slot);
  if (m.radius <= 0.0) {
    places[2u * slot] = vec4f(pos[i].xyz, 0.0);
    return;
  }
  let by = vec3f(
    f32(atomicExchange(&acc[3u * i], 0)),
    f32(atomicExchange(&acc[3u * i + 1u], 0)),
    f32(atomicExchange(&acc[3u * i + 2u], 0)),
  ) / SCALE;
  var p = keepIn(m.field, m.radius, pos[i].xyz + by);
  var went = vec4i(0, 0, 0, 0);
  var side = SHRINK;
  for (var k = 0; k < 3; k++) {
    if (setup.wraps[k] == 0u) { continue; }
    let turnsOver = round(p[k] / setup.box[k]);
    p[k] -= turnsOver * setup.box[k];
    went[k] = i32(turnsOver);
    side = min(side, setup.box[k] * 0.5 - abs(p[k]));
  }
  pos[i] = vec4f(p, 0.0);
  around[i] += went;
  places[2u * slot] = vec4f(p, max(0.0, side / SHRINK));
  places[2u * slot + 1u] = turns[i];
}

/** Where the molecules that are being measured are, with the times they went round added back. */
@compute @workgroup_size(${GROUP})
fn gather(@builtin(global_invocation_id) id: vec3u) {
  let k = id.x;
  if (k >= setup.members) { return; }
  let i = members[k];
  samples[setup.gatherAt * setup.members + k] = vec4f(
    pos[i].xyz + vec3f(around[i].xyz) * setup.box,
    0.0,
  );
}
`;
