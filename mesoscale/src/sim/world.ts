import { bellFrom, randomFrom } from './random';
import { driftIn, turnIn } from './water';

/** How far inside a room a place is, in nanometres. Negative outside. */
export type Room = (x: number, y: number, z: number) => number;

/** Molecules that are alike: one kind in one room. */
export interface Swarm {
  /** Radius for bumping. */
  readonly bump: number;
  /** Radius for drifting. */
  readonly drift: number;
  readonly count: number;
  readonly room: Room | null;
}

export interface Setup {
  readonly size: readonly [number, number, number];
  /** Whether what leaves on one side comes in on the other. */
  readonly wraps: readonly [boolean, boolean, boolean];
  readonly swarms: readonly Swarm[];
  /** x, y, z and radius of balls that never move. */
  readonly solids: Float32Array;
  readonly seed: number;
}

/** Numbers for each molecule in what is sent to be drawn: place, size, and turn. */
export const PLACE = 8;

/**
 * Nanoseconds in a step. Shorter ones change how fast a crowd of proteins spreads by less than 5 %:
 * at 28 % of the volume, steps of 1, 0.5, 0.25 and 0.125 ns give 0.59, 0.55, 0.54 and 0.53 of the
 * speed in water.
 */
export const STEP = 0.5;

/** Molecules that would stick out of a side that wraps round get smaller there, over this length. */
const SHRINK = 0.4;

/**
 * Molecules in water: each step they move and turn at random, as far as Stokes and Einstein say.
 * Where two then overlap they bounce apart, the more mobile one farther (after Heyes and Melrose
 * 1993). Nothing else acts on them.
 */
export class World {
  readonly count: number;
  /** Which swarm each molecule belongs to. */
  readonly swarm: Uint16Array;
  /** In the box. */
  readonly x: Float64Array;
  readonly y: Float64Array;
  readonly z: Float64Array;
  /** How often it went round in each direction, in nanometres. */
  readonly aroundX: Float64Array;
  readonly aroundY: Float64Array;
  readonly aroundZ: Float64Array;
  /** Whether it takes part. */
  readonly active: Uint8Array;
  readonly turn: Float32Array;
  /** Nanoseconds since the start. */
  time = 0;

  private readonly radius: Float64Array;
  private readonly speed: Float64Array;
  private readonly spin: Float64Array;
  private readonly mobility: Float64Array;
  private readonly bell: () => number;
  private readonly random: () => number;

  private readonly cells: [number, number, number];
  private readonly heads: Int32Array;
  private readonly next: Int32Array;
  /** Cells that a pair's second one can be in depend on size, so molecules go in order of size. */
  private readonly solidHeads: Int32Array;
  private readonly solidNext: Int32Array;
  private readonly largestSolid: number;
  private readonly largest: number;

  constructor(readonly setup: Setup) {
    const { swarms, size, solids, seed } = setup;
    this.random = randomFrom(seed);
    this.bell = bellFrom(this.random);
    this.count = swarms.reduce((sum, { count }) => sum + count, 0);
    const n = this.count;
    this.swarm = new Uint16Array(n);
    this.radius = new Float64Array(n);
    this.speed = new Float64Array(n);
    this.spin = new Float64Array(n);
    this.mobility = new Float64Array(n);
    [this.x, this.y, this.z] = [new Float64Array(n), new Float64Array(n), new Float64Array(n)];
    [this.aroundX, this.aroundY, this.aroundZ] = [
      new Float64Array(n),
      new Float64Array(n),
      new Float64Array(n),
    ];
    this.active = new Uint8Array(n).fill(1);
    this.turn = new Float32Array(4 * n);
    let i = 0;
    swarms.forEach((one, k) => {
      for (let j = 0; j < one.count; j++, i++) {
        this.swarm[i] = k;
        this.radius[i] = one.bump;
        this.mobility[i] = driftIn(one.drift);
        this.speed[i] = Math.sqrt(2 * driftIn(one.drift));
        this.spin[i] = Math.sqrt(2 * turnIn(one.drift));
        this.turn[4 * i + 3] = 1;
      }
    });
    this.cells = size.map((x) => Math.max(1, Math.floor(x / CELL))) as [number, number, number];
    const total = this.cells[0] * this.cells[1] * this.cells[2];
    this.heads = new Int32Array(total);
    this.next = new Int32Array(n);
    this.solidHeads = new Int32Array(total).fill(-1);
    this.solidNext = new Int32Array(solids.length / 4).fill(-1);
    let largest = 0;
    for (let k = 0; k < solids.length / 4; k++) {
      const cell = this.cellOf(solids[4 * k]!, solids[4 * k + 1]!, solids[4 * k + 2]!);
      this.solidNext[k] = this.solidHeads[cell]!;
      this.solidHeads[cell] = k;
      largest = Math.max(largest, solids[4 * k + 3]!);
    }
    this.largestSolid = largest;
    this.largest = Math.max(0, ...swarms.map(({ bump }) => bump));
  }

  /** The box without what is solid, or a room of it, by trying places. */
  spaceOf(room: Room | null, tries = 30_000): number {
    const [w, h, d] = this.setup.size;
    const random = randomFrom(7);
    let free = 0;
    for (let i = 0; i < tries; i++) {
      const [x, y, z] = [(random() - 0.5) * w, (random() - 0.5) * h, (random() - 0.5) * d];
      if (room && room(x, y, z) <= 0) continue;
      if (!this.isSolidAt(x, y, z, 0)) free++;
    }
    return (w * h * d * free) / tries;
  }

  /** Whether a ball there would touch something solid. */
  isSolidAt(x: number, y: number, z: number, radius: number): boolean {
    const { solids } = this.setup;
    let hit = false;
    this.around(x, y, z, radius + this.largestSolid, (cell) => {
      for (let k = this.solidHeads[cell]!; k >= 0 && !hit; k = this.solidNext[k]!) {
        const reach = radius + solids[4 * k + 3]!;
        const [dx, dy, dz] = this.apart(
          x - solids[4 * k]!,
          y - solids[4 * k + 1]!,
          z - solids[4 * k + 2]!,
        );
        if (dx * dx + dy * dy + dz * dz < reach * reach) hit = true;
      }
    });
    return hit;
  }

  /**
   * Finds a place for every molecule, the large ones first. None is ever left out: one that finds
   * no room starts where it overlaps, and is pushed free afterwards.
   */
  scatter(tries = 60): void {
    const [w, h, d] = this.setup.size;
    const order = Array.from({ length: this.count }, (_, i) => i).sort(
      (a, b) => this.radius[b]! - this.radius[a]!,
    );
    this.heads.fill(-1);
    for (const i of order) {
      const { room } = this.setup.swarms[this.swarm[i]!]!;
      const r = this.radius[i]!;
      let [bestX, bestY, bestZ, least] = [0, 0, 0, Infinity];
      // Only spots inside this molecule's own room are counted. Where a room is a small part of
      // the box, as in blocks side by side, every try would otherwise be spent missing it.
      for (let k = 0, drawn = 0; k < tries * 20 && drawn < tries * 60 && least > 0; drawn++) {
        const [x, y, z] = [
          (this.random() - 0.5) * w,
          (this.random() - 0.5) * h,
          (this.random() - 0.5) * d,
        ];
        if (this.wallAt(room, x, y, z) < r) continue;
        k++;
        const overlap = this.overlapAt(i, x, y, z) + (this.isSolidAt(x, y, z, r) ? 2 * r : 0);
        if (overlap < least) [bestX, bestY, bestZ, least] = [x, y, z, overlap];
        if (k > tries && least < Infinity) break;
      }
      if (least === Infinity) {
        // Hardly any room at all: anywhere inside will do.
        for (let k = 0; k < 20_000; k++) {
          const [x, y, z] = [
            (this.random() - 0.5) * w,
            (this.random() - 0.5) * h,
            (this.random() - 0.5) * d,
          ];
          if (this.wallAt(room, x, y, z) > Math.min(r, k > 10_000 ? 0 : r / 2)) {
            [bestX, bestY, bestZ] = [x, y, z];
            break;
          }
        }
      }
      this.x[i] = bestX;
      this.y[i] = bestY;
      this.z[i] = bestZ;
      const cell = this.cellOf(bestX, bestY, bestZ);
      this.next[i] = this.heads[cell]!;
      this.heads[cell] = i;
      const [a, b, c] = [this.random(), 2 * Math.PI * this.random(), 2 * Math.PI * this.random()];
      this.turn.set(
        [
          Math.sqrt(1 - a) * Math.sin(b),
          Math.sqrt(1 - a) * Math.cos(b),
          Math.sqrt(a) * Math.sin(c),
          Math.sqrt(a) * Math.cos(c),
        ],
        4 * i,
      );
    }
    this.settle();
    this.aroundX.fill(0);
    this.aroundY.fill(0);
    this.aroundZ.fill(0);
  }

  /** Lets go what overlaps after molecules have joined, without any time passing. */
  settle(): void {
    for (let k = 0; k < 40; k++) this.push(1);
  }

  /** One step of `dt` nanoseconds. */
  step(dt = STEP): void {
    const root = Math.sqrt(dt);
    const { bell, turn } = this;
    for (let i = 0; i < this.count; i++) {
      if (!this.active[i]) continue;
      const far = this.speed[i]! * root;
      this.x[i]! += far * bell();
      this.y[i]! += far * bell();
      this.z[i]! += far * bell();
      // A small turn about a random axis.
      const half = 0.5 * this.spin[i]! * root;
      const [p, q, r] = [half * bell(), half * bell(), half * bell()];
      const at = 4 * i;
      const [a, b, c, e] = [turn[at]!, turn[at + 1]!, turn[at + 2]!, turn[at + 3]!];
      const [na, nb, nc, ne] = [
        a + p * e + q * c - r * b,
        b + q * e + r * a - p * c,
        c + r * e + p * b - q * a,
        e - p * a - q * b - r * c,
      ];
      const k = 1 / Math.sqrt(na * na + nb * nb + nc * nc + ne * ne);
      turn[at] = na * k;
      turn[at + 1] = nb * k;
      turn[at + 2] = nc * k;
      turn[at + 3] = ne * k;
    }
    this.push(2);
    this.time += dt;
  }

  /** How deep each that takes part is in another, as a part of its own radius. For tests. */
  overlaps(): number[] {
    this.fill();
    const depths: number[] = [];
    for (let i = 0; i < this.count; i++) {
      if (!this.active[i]) continue;
      depths.push(this.overlapAt(i, this.x[i]!, this.y[i]!, this.z[i]!, true) / this.radius[i]!);
    }
    return depths;
  }

  /** Places, sizes and turns, for drawing. What doesn't take part has the size 0. */
  write(into: Float32Array): void {
    const { size, wraps } = this.setup;
    for (let i = 0; i < this.count; i++) {
      const at = PLACE * i;
      const [x, y, z] = [this.x[i]!, this.y[i]!, this.z[i]!];
      let side = SHRINK;
      if (wraps[0]) side = Math.min(side, size[0] / 2 - Math.abs(x));
      if (wraps[1]) side = Math.min(side, size[1] / 2 - Math.abs(y));
      if (wraps[2]) side = Math.min(side, size[2] / 2 - Math.abs(z));
      into[at] = x;
      into[at + 1] = y;
      into[at + 2] = z;
      into[at + 3] = this.active[i] ? Math.max(0, side / SHRINK) : 0;
      for (let k = 0; k < 4; k++) into[at + 4 + k] = this.turn[4 * i + k]!;
    }
  }

  // ── Bumping ──────────────────────────────────────────────────────────────

  /**
   * Moves apart what overlaps: until it touches (1), or as far beyond that as it was too deep (2).
   * The second is how a random walk leaves a wall, so it is right for steps in time; with the first
   * a crowd would get about a quarter too fast at steps of 1 ns.
   */
  private push(bounce: 1 | 2): void {
    const { setup, x, y, z, radius, mobility, active } = this;
    const { solids, swarms } = setup;
    this.fill();
    const [cw, ch, cd] = this.cells;
    const [w, h, d] = setup.size;
    const [wx, wy, wz] = setup.wraps;
    for (let i = 0; i < this.count; i++) {
      if (!active[i]) continue;
      const ri = radius[i]!;
      // Each pair is found from its larger one.
      const reach = Math.max(2 * ri, ri + this.largestSolid);
      const [fx, tx] = span(x[i]!, reach, w, cw, wx);
      const [fy, ty] = span(y[i]!, reach, h, ch, wy);
      const [fz, tz] = span(z[i]!, reach, d, cd, wz);
      for (let cz = fz; cz <= tz; cz++) {
        for (let cy = fy; cy <= ty; cy++) {
          const row = cw * (wrap(cy, ch) + ch * wrap(cz, cd));
          for (let cx = fx; cx <= tx; cx++) {
            const cell = wrap(cx, cw) + row;
            for (let j = this.heads[cell]!; j >= 0; j = this.next[j]!) {
              const rj = radius[j]!;
              if (rj > ri || (rj === ri && j >= i)) continue;
              let dx = x[i]! - x[j]!;
              let dy = y[i]! - y[j]!;
              let dz = z[i]! - z[j]!;
              if (wx) dx -= w * Math.round(dx / w);
              if (wy) dy -= h * Math.round(dy / h);
              if (wz) dz -= d * Math.round(dz / d);
              const touch = ri + rj;
              const far2 = dx * dx + dy * dy + dz * dz;
              if (far2 >= touch * touch || far2 < 1e-12) continue;
              const far = Math.sqrt(far2);
              const part = mobility[i]! / (mobility[i]! + mobility[j]!);
              const k = (bounce * (touch - far)) / far;
              x[i]! += dx * k * part;
              y[i]! += dy * k * part;
              z[i]! += dz * k * part;
              x[j]! -= dx * k * (1 - part);
              y[j]! -= dy * k * (1 - part);
              z[j]! -= dz * k * (1 - part);
            }
            for (let j = this.solidHeads[cell]!; j >= 0; j = this.solidNext[j]!) {
              let dx = x[i]! - solids[4 * j]!;
              let dy = y[i]! - solids[4 * j + 1]!;
              let dz = z[i]! - solids[4 * j + 2]!;
              if (wx) dx -= w * Math.round(dx / w);
              if (wy) dy -= h * Math.round(dy / h);
              if (wz) dz -= d * Math.round(dz / d);
              const touch = ri + solids[4 * j + 3]!;
              const far2 = dx * dx + dy * dy + dz * dz;
              if (far2 >= touch * touch || far2 < 1e-12) continue;
              const far = Math.sqrt(far2);
              const k = (bounce * (touch - far)) / far;
              x[i]! += dx * k;
              y[i]! += dy * k;
              z[i]! += dz * k;
            }
          }
        }
      }
    }
    for (let i = 0; i < this.count; i++) {
      if (!active[i]) continue;
      const { room } = swarms[this.swarm[i]!]!;
      if (room || !wx || !wy || !wz) this.keepIn(room, i, bounce);
      if (wx) {
        const turns = w * Math.round(x[i]! / w);
        x[i]! -= turns;
        this.aroundX[i]! += turns;
      }
      if (wy) {
        const turns = h * Math.round(y[i]! / h);
        y[i]! -= turns;
        this.aroundY[i]! += turns;
      }
      if (wz) {
        const turns = d * Math.round(z[i]! / d);
        z[i]! -= turns;
        this.aroundZ[i]! += turns;
      }
    }
  }

  /** Away from the walls, straight. */
  private keepIn(room: Room | null, i: number, bounce: number): void {
    const r = this.radius[i]!;
    for (let k = 0; k < 3; k++) {
      const [x, y, z] = [this.x[i]!, this.y[i]!, this.z[i]!];
      const inside = this.wallAt(room, x, y, z);
      if (inside >= r) return;
      const e = 0.01;
      const gx = this.wallAt(room, x + e, y, z) - this.wallAt(room, x - e, y, z);
      const gy = this.wallAt(room, x, y + e, z) - this.wallAt(room, x, y - e, z);
      const gz = this.wallAt(room, x, y, z + e) - this.wallAt(room, x, y, z - e);
      const size = Math.hypot(gx, gy, gz);
      if (size < 1e-9) return;
      const far = ((k === 0 ? bounce : 1) * (r - inside)) / size;
      this.x[i]! += gx * far;
      this.y[i]! += gy * far;
      this.z[i]! += gz * far;
    }
  }

  /** How far the nearest wall is, of the room or of the box. */
  private wallAt(room: Room | null, x: number, y: number, z: number): number {
    const { size, wraps } = this.setup;
    let inside = room ? room(x, y, z) : Infinity;
    if (!wraps[0]) inside = Math.min(inside, size[0] / 2 - Math.abs(x));
    if (!wraps[1]) inside = Math.min(inside, size[1] / 2 - Math.abs(y));
    if (!wraps[2]) inside = Math.min(inside, size[2] / 2 - Math.abs(z));
    return inside;
  }

  /** How deep a molecule there would be in the others that are in the grid. */
  private overlapAt(i: number, x: number, y: number, z: number, onlyActive = false): number {
    const r = this.radius[i]!;
    let deepest = 0;
    this.around(x, y, z, r + this.largest, (cell) => {
      for (let j = this.heads[cell]!; j >= 0; j = this.next[j]!) {
        if (j === i || (onlyActive && !this.active[j])) continue;
        const [dx, dy, dz] = this.apart(x - this.x[j]!, y - this.y[j]!, z - this.z[j]!);
        deepest = Math.max(deepest, r + this.radius[j]! - Math.sqrt(dx * dx + dy * dy + dz * dz));
      }
    });
    return deepest;
  }

  private apart(dx: number, dy: number, dz: number): [number, number, number] {
    const { size, wraps } = this.setup;
    return [
      wraps[0] ? dx - size[0] * Math.round(dx / size[0]) : dx,
      wraps[1] ? dy - size[1] * Math.round(dy / size[1]) : dy,
      wraps[2] ? dz - size[2] * Math.round(dz / size[2]) : dz,
    ];
  }

  private around(
    x: number,
    y: number,
    z: number,
    reach: number,
    visit: (cell: number) => void,
  ): void {
    const { size, wraps } = this.setup;
    const [cw, ch, cd] = this.cells;
    const [fx, tx] = span(x, reach, size[0], cw, wraps[0]);
    const [fy, ty] = span(y, reach, size[1], ch, wraps[1]);
    const [fz, tz] = span(z, reach, size[2], cd, wraps[2]);
    for (let cz = fz; cz <= tz; cz++) {
      for (let cy = fy; cy <= ty; cy++) {
        const row = cw * (wrap(cy, ch) + ch * wrap(cz, cd));
        for (let cx = fx; cx <= tx; cx++) visit(wrap(cx, cw) + row);
      }
    }
  }

  private fill(): void {
    this.heads.fill(-1);
    for (let i = 0; i < this.count; i++) {
      if (!this.active[i]) continue;
      const cell = this.cellOf(this.x[i]!, this.y[i]!, this.z[i]!);
      this.next[i] = this.heads[cell]!;
      this.heads[cell] = i;
    }
  }

  private cellOf(x: number, y: number, z: number): number {
    const [w, h, d] = this.setup.size;
    const [cw, ch, cd] = this.cells;
    const [wx, wy, wz] = this.setup.wraps;
    const cx = Math.floor((x / w + 0.5) * cw);
    const cy = Math.floor((y / h + 0.5) * ch);
    const cz = Math.floor((z / d + 0.5) * cd);
    return (
      (wx ? wrap(cx, cw) : clamp(cx, cw)) +
      cw * ((wy ? wrap(cy, ch) : clamp(cy, ch)) + ch * (wz ? wrap(cz, cd) : clamp(cz, cd)))
    );
  }
}

/** Side of the cells in which neighbours are looked up, in nanometres. */
const CELL = 5.5;

/** Nearly all are inside already, and dividing is slow. */
const wrap = (i: number, n: number): number => (i >= 0 && i < n ? i : ((i % n) + n) % n);
const clamp = (i: number, n: number): number => Math.max(0, Math.min(n - 1, i));

/** Which cells are within reach, each only once. */
function span(
  at: number,
  reach: number,
  size: number,
  cells: number,
  wraps: boolean,
): [number, number] {
  const from = Math.floor(((at - reach) / size + 0.5) * cells);
  const to = Math.floor(((at + reach) / size + 0.5) * cells);
  if (!wraps) return [clamp(from, cells), clamp(to, cells)];
  return to - from >= cells ? [0, cells - 1] : [from, to];
}
