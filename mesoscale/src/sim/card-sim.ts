import type { Field } from './field';
import { GROUP, KERNELS } from './card-kernels';
import { PLACE } from './world';

/** Side of the cells in which neighbours are looked up, in nanometres. As on the processor. */
const CELL = 5.5;

/** Molecules kept in each cell. Scenes ask for more if they begin with more anywhere. */
const LEAST_CAPACITY = 16;

/**
 * Steps whose samples are kept, so that a measurement can follow a whole batch of steps. More than
 * this and a batch outlasts a picture, and fewer steps get done in a second, not more.
 */
export const GATHERS = 12;

/** What the card needs to know about the molecules that swim. */
export interface CardSetup {
  readonly size: readonly [number, number, number];
  readonly wraps: readonly [boolean, boolean, boolean];
  /** For each molecule, in the order the swarms come. */
  readonly radius: Float32Array;
  readonly mobility: Float32Array;
  readonly speed: Float32Array;
  readonly spin: Float32Array;
  /** The room each is kept in: 0 for none, else one more than the room's place in `fields`. */
  readonly field: Uint32Array;
  /** Where each goes among the places that are drawn. */
  readonly slot: Uint32Array;
  /** Whether each takes part. */
  readonly active: Uint8Array;
  /** Where they all begin: place, size and turn for each, as the worker scattered them. */
  readonly places: Float32Array;
  /** x, y, z and radius of balls that never move. */
  readonly solids: Float32Array;
  readonly fields: readonly Field[];
}

/** One snapshot of the places, as they were a frame or two ago. */
interface Pending {
  readonly buffer: GPUBuffer;
  busy: boolean;
}

/**
 * The world in motion on the graphics card. It takes the same step as `World`, with the same
 * numbers, but every molecule at once; `step` leaves the places where the drawing reads them.
 */
export class CardSim {
  readonly count: number;
  /** The first place that swims, and how many places swim, in copies. */
  readonly from: number;
  readonly places: number;
  /** How often a cell held more than it has room for. Should stay at zero. */
  overflow = 0;

  private readonly device: GPUDevice;
  private readonly cells: [number, number, number];
  /** How many molecules each cell has room for. */
  readonly capacity: number;
  private readonly largestSolid: number;
  private readonly buffers: Record<string, GPUBuffer> = {};
  private readonly pipelines: Record<string, GPUComputePipeline> = {};
  private readonly groups: Record<string, GPUBindGroup> = {};
  private readonly snapshots: Pending[] = [];
  private readonly setupData = new ArrayBuffer(80);
  private members = 0;
  private seed = 1;
  private gone = false;
  private module: GPUShaderModule | null = null;
  private snapshot: Float32Array | null = null;

  /**
   * Builds the world on the card and makes sure the card took it: anything it refuses is told,
   * rather than left to show a scene that stands still while the clock runs on.
   */
  static async open(
    device: GPUDevice,
    target: GPUBuffer,
    setup: CardSetup,
    capacity = 0,
  ): Promise<CardSim> {
    device.pushErrorScope('validation');
    const sim = new CardSim(device, target, setup, capacity);
    const told = await sim.module!.getCompilationInfo();
    const trouble = told.messages.filter(({ type }) => type === 'error');
    const refused = await device.popErrorScope();
    if (trouble.length > 0 || refused) {
      sim.dispose();
      const first = trouble[0];
      throw new Error(
        first ? `${first.message} (line ${first.lineNum})` : (refused?.message ?? 'refused'),
      );
    }
    return sim;
  }

  private constructor(
    device: GPUDevice,
    private readonly target: GPUBuffer,
    private readonly setup: CardSetup,
    capacity: number,
  ) {
    this.device = device;
    const { size, radius, slot, solids } = setup;
    this.count = radius.length;
    this.cells = size.map((side) => Math.max(1, Math.floor(side / CELL))) as [
      number,
      number,
      number,
    ];
    this.from = Math.min(...slot);
    this.places = Math.max(...slot) + 1 - this.from;
    this.capacity = Math.max(capacity, capacityFor(this, setup));
    let largest = 0;
    for (let k = 3; k < solids.length; k += 4) largest = Math.max(largest, solids[k]!);
    this.largestSolid = largest;
    this.make();
  }

  get cellCount(): number {
    return this.cells[0] * this.cells[1] * this.cells[2];
  }

  /**
   * One or more steps of the usual length, with the places left ready to be drawn. Each step is
   * sent on its own, because what the kernels are told differs from one step to the next. Gives
   * back how many were taken: while a measurement runs, only as many as its samples have room for.
   */
  step(steps: number, dt: number, gather = false): number {
    if (this.gone || steps <= 0) return 0;
    const taken = gather ? Math.min(steps, GATHERS) : steps;
    for (let k = 0; k < taken; k++) {
      this.writeSetup(dt, 2, k);
      const first = this.device.createCommandEncoder();
      this.run(first, ['clear', 'kick', 'push', 'apply']);
      this.device.queue.submit([first.finish()]);
      // A second look at what still overlaps. On the processor one sweep does for both, because it
      // moves each molecule as it goes; here they all move at once, so the first leaves more behind.
      this.writeSetup(0, 1, k);
      const again = this.device.createCommandEncoder();
      this.run(again, ['clear', 'join', 'push', 'apply']);
      if (gather && this.members > 0) this.run(again, ['gather']);
      this.device.queue.submit([again.finish()]);
    }
    return taken;
  }

  /** Lets go what overlaps, without any time passing. */
  settle(times = 40): void {
    if (this.gone) return;
    for (let k = 0; k < times; k++) {
      this.writeSetup(0, 1);
      const encoder = this.device.createCommandEncoder();
      this.run(encoder, ['clear', 'join', 'push', 'apply']);
      this.device.queue.submit([encoder.finish()]);
    }
  }

  /** Lets as many take part as a crowding asks for. */
  setActive(active: Uint8Array): void {
    if (this.gone) return;
    const mols = this.molecules(active);
    this.device.queue.writeBuffer(this.buffers.mols!, 0, mols);
  }

  /** The molecules whose spreading is being measured, by their number in the world. */
  watch(members: Int32Array | null): void {
    if (this.gone) return;
    this.buffers.members?.destroy();
    this.buffers.samples?.destroy();
    delete this.buffers.members;
    delete this.buffers.samples;
    delete this.groups.gather;
    this.members = members?.length ?? 0;
    if (!members || members.length === 0) return;
    this.buffers.members = this.write(Uint32Array.from(members), GPUBufferUsage.STORAGE);
    this.buffers.samples = this.device.createBuffer({
      size: 16 * GATHERS * members.length,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC,
    });
    this.groups.gather = this.bind('gather', [0, 1, 11, 12, 13]);
  }

  /**
   * Where the molecules that are measured were after each of the last `steps` steps, with the times
   * they went round the box added back on. Four numbers each, step after step.
   */
  async readSamples(steps: number): Promise<Float32Array | null> {
    if (this.gone || this.members === 0 || steps <= 0) return null;
    const read = this.device.createBuffer({
      size: 16 * this.members * Math.min(steps, GATHERS),
      usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
    });
    const encoder = this.device.createCommandEncoder();
    encoder.copyBufferToBuffer(this.buffers.samples!, 0, read, 0, read.size);
    this.device.queue.submit([encoder.finish()]);
    await read.mapAsync(GPUMapMode.READ);
    const out = new Float32Array(read.getMappedRange()).slice();
    read.unmap();
    read.destroy();
    return out;
  }

  /**
   * The places as they are now, for working out what is under the pointer. Null while an earlier
   * snapshot is still on its way: the drawing goes on either way, so none is ever waited for.
   */
  async readPlaces(): Promise<Float32Array | null> {
    if (this.gone) return null;
    const free = this.snapshots.find((one) => !one.busy);
    if (!free) return null;
    free.busy = true;
    const encoder = this.device.createCommandEncoder();
    encoder.copyBufferToBuffer(
      this.target,
      4 * PLACE * this.from,
      free.buffer,
      0,
      free.buffer.size,
    );
    this.device.queue.submit([encoder.finish()]);
    try {
      await free.buffer.mapAsync(GPUMapMode.READ);
      if (this.gone) return null;
      // Always the same array: whoever reads it wants the places as they are now, not a history.
      this.snapshot ??= new Float32Array(PLACE * this.places);
      this.snapshot.set(new Float32Array(free.buffer.getMappedRange()));
      free.buffer.unmap();
      return this.snapshot;
    } catch {
      return null;
    } finally {
      free.busy = false;
    }
  }

  /** How often a cell has held more molecules than it has room for. */
  async readOverflow(): Promise<number> {
    if (this.gone) return 0;
    const read = this.device.createBuffer({
      size: 4,
      usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
    });
    const encoder = this.device.createCommandEncoder();
    encoder.copyBufferToBuffer(this.buffers.counts!, 4 * this.cellCount, read, 0, 4);
    this.device.queue.submit([encoder.finish()]);
    await read.mapAsync(GPUMapMode.READ);
    this.overflow = new Uint32Array(read.getMappedRange())[0] ?? 0;
    read.unmap();
    read.destroy();
    return this.overflow;
  }

  dispose(): void {
    this.gone = true;
    for (const buffer of Object.values(this.buffers)) buffer.destroy();
    for (const { buffer } of this.snapshots) {
      try {
        buffer.destroy();
      } catch {
        // It may still be mapped; the card lets it go with the scene.
      }
    }
  }

  // ── Setting up ───────────────────────────────────────────────────────────

  private make(): void {
    const { device, setup, count } = this;
    const { solids, fields, active } = setup;
    const positions = new Float32Array(4 * count);
    const turns = new Float32Array(4 * count);
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < 3; k++) positions[4 * i + k] = setup.places[PLACE * i + k]!;
      for (let k = 0; k < 4; k++) turns[4 * i + k] = setup.places[PLACE * i + 4 + k]!;
    }
    const storage = GPUBufferUsage.STORAGE;
    this.buffers.pos = this.write(positions, storage);
    this.buffers.turns = this.write(turns, storage);
    this.buffers.mols = this.write(this.molecules(active), storage);
    this.buffers.around = this.write(new Int32Array(4 * count), storage);
    this.buffers.acc = this.write(new Int32Array(3 * count), storage);
    this.buffers.counts = this.write(new Uint32Array(this.cellCount + 1), storage);
    this.buffers.items = this.write(new Uint32Array(this.cellCount * this.capacity), storage);
    this.buffers.solids = this.write(
      solids.length > 0 ? solids : new Float32Array(4),
      GPUBufferUsage.STORAGE,
    );
    this.buffers.solidGrid = this.write(this.solidGrid(), storage);
    this.buffers.fields = this.write(packFields(fields), storage);
    this.buffers.setup = device.createBuffer({
      size: this.setupData.byteLength,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    const module = device.createShaderModule({ code: KERNELS, label: 'the jostling' });
    this.module = module;
    const named: Record<string, number[]> = {
      clear: [0, 4],
      kick: [0, 1, 2, 3, 4, 5],
      join: [0, 1, 2, 4, 5],
      push: [0, 1, 2, 4, 5, 6, 7, 8],
      apply: [0, 1, 2, 3, 6, 9, 10, 11],
    };
    for (const [name, bindings] of Object.entries(named)) {
      this.pipelines[name] = device.createComputePipeline({
        layout: 'auto',
        compute: { module, entryPoint: name },
        label: name,
      });
      this.groups[name] = this.bind(name, bindings);
    }
    this.pipelines.gather = device.createComputePipeline({
      layout: 'auto',
      compute: { module, entryPoint: 'gather' },
      label: 'gather',
    });
    for (let k = 0; k < 3; k++) {
      this.snapshots.push({
        buffer: device.createBuffer({
          size: 4 * PLACE * this.places,
          usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
        }),
        busy: false,
      });
    }
  }

  /** Eight numbers for each molecule, as the kernels read them. */
  private molecules(active: Uint8Array): Float32Array {
    const { radius, mobility, speed, spin, field, slot } = this.setup;
    const out = new Float32Array(8 * this.count);
    for (let i = 0; i < this.count; i++) {
      const on = active[i] ? 1 : 0;
      out[8 * i] = on * radius[i]!;
      out[8 * i + 1] = mobility[i]!;
      out[8 * i + 2] = speed[i]!;
      out[8 * i + 3] = spin[i]!;
      out[8 * i + 4] = field[i]!;
      out[8 * i + 5] = slot[i]!;
    }
    return out;
  }

  /** The balls that never move, sorted into cells: where each cell begins, then what is in them. */
  private solidGrid(): Uint32Array {
    const { solids } = this.setup;
    const n = solids.length / 4;
    const cells = this.cellCount;
    const starts = new Uint32Array(cells + 1);
    const which = new Uint32Array(n);
    for (let k = 0; k < n; k++) {
      which[k] = this.cellOf(solids[4 * k]!, solids[4 * k + 1]!, solids[4 * k + 2]!);
      starts[which[k]! + 1]!++;
    }
    for (let c = 0; c < cells; c++) starts[c + 1]! += starts[c]!;
    const out = new Uint32Array(cells + 1 + Math.max(1, n));
    out.set(starts);
    const at = starts.slice(0, cells);
    for (let k = 0; k < n; k++) out[cells + 1 + at[which[k]!]!++] = k;
    return out;
  }

  cellOf(x: number, y: number, z: number): number {
    const { size, wraps } = this.setup;
    const [cw, ch, cd] = this.cells;
    const along = (value: number, side: number, cells: number, round: boolean): number => {
      const i = Math.floor((value / side + 0.5) * cells);
      return round ? ((i % cells) + cells) % cells : Math.max(0, Math.min(cells - 1, i));
    };
    return (
      along(x, size[0], cw, wraps[0]) +
      cw * (along(y, size[1], ch, wraps[1]) + ch * along(z, size[2], cd, wraps[2]))
    );
  }

  private writeSetup(dt: number, bounce: number, gatherAt = 0): void {
    const { size, wraps } = this.setup;
    const numbers = new Float32Array(this.setupData);
    const whole = new Uint32Array(this.setupData);
    numbers.set(size, 0);
    numbers[3] = dt;
    whole.set(this.cells, 4);
    whole[7] = this.capacity;
    whole.set(
      wraps.map((one) => (one ? 1 : 0)),
      8,
    );
    whole[11] = this.count;
    numbers[12] = bounce;
    numbers[13] = this.largestSolid;
    whole[14] = this.seed++;
    whole[15] = this.members;
    whole[16] = gatherAt;
    this.device.queue.writeBuffer(this.buffers.setup!, 0, this.setupData);
  }

  private run(encoder: GPUCommandEncoder, names: readonly string[]): void {
    const pass = encoder.beginComputePass();
    for (const name of names) {
      pass.setPipeline(this.pipelines[name]!);
      pass.setBindGroup(0, this.groups[name]!);
      const over = name === 'clear' ? this.cellCount + 1 : this.count;
      pass.dispatchWorkgroups(Math.ceil(over / GROUP));
    }
    pass.end();
  }

  private bind(name: string, bindings: readonly number[]): GPUBindGroup {
    const named: Record<number, GPUBuffer> = {
      0: this.buffers.setup!,
      1: this.buffers.pos!,
      2: this.buffers.mols!,
      3: this.buffers.turns!,
      4: this.buffers.counts!,
      5: this.buffers.items!,
      6: this.buffers.acc!,
      7: this.buffers.solids!,
      8: this.buffers.solidGrid!,
      9: this.buffers.fields!,
      10: this.target,
      11: this.buffers.around!,
      12: this.buffers.samples!,
      13: this.buffers.members!,
    };
    return this.device.createBindGroup({
      layout: this.pipelines[name]!.getBindGroupLayout(0),
      entries: bindings.map((binding) => ({ binding, resource: { buffer: named[binding]! } })),
    });
  }

  private write(data: Float32Array | Uint32Array | Int32Array, usage: number): GPUBuffer {
    const buffer = this.device.createBuffer({
      size: Math.max(16, data.byteLength),
      usage: usage | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC,
    });
    this.device.queue.writeBuffer(buffer, 0, data as unknown as ArrayBufferView);
    return buffer;
  }
}

/** Room for the most molecules any cell begins with, and half as many again on top. */
function capacityFor(sim: Pick<CardSim, 'cellOf'>, setup: CardSetup): number {
  const held = new Map<number, number>();
  let most = 0;
  const { places, radius } = setup;
  for (let i = 0; i < radius.length; i++) {
    const cell = sim.cellOf(places[PLACE * i]!, places[PLACE * i + 1]!, places[PLACE * i + 2]!);
    const now = (held.get(cell) ?? 0) + 1;
    held.set(cell, now);
    most = Math.max(most, now);
  }
  return Math.max(LEAST_CAPACITY, Math.ceil(1.5 * most));
}

/** The rooms one after another: eight numbers about each, then all of their samples. */
function packFields(fields: readonly Field[]): Float32Array {
  const total = fields.reduce((sum, { data }) => sum + data.length, 0);
  const out = new Float32Array(Math.max(8, 8 * fields.length + total));
  let at = 8 * fields.length;
  fields.forEach(({ dims, size, data }, k) => {
    out.set([...dims, ...size, at, 0], 8 * k);
    out.set(data, at);
    at += data.length;
  });
  return out;
}
