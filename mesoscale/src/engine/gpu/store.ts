import { cutsByBead } from '../picking';
import type { Group, GroupLook, Scene, Vec3 } from '../types';

/** Numbers for each copy: place, size and turn. */
const PLACE = 8;
/** One for each group, at distances that the card asks for. */
const GROUP_SIZE = 288;
const GROUP_STEP = 512;

const FRONT: Readonly<Record<Group['front'], number>> = { never: 0, marked: 1, always: 2 };

interface Stored {
  readonly group: Group;
  readonly index: number;
  /** Its first ball and its first copy. */
  readonly bead: number;
  readonly place: number;
  places: Float32Array;
}

/** A scene on the graphics card. Each body is there once, and a copy only is a place and a turn. */
export class Store {
  beads: GPUBuffer | null = null;
  places: GPUBuffer | null = null;
  groups: GPUBuffer | null = null;
  scene: Scene | null = null;
  /** Goes up when the buffers are others. */
  version = 0;
  readonly stored = new Map<string, Stored>();
  private readonly updatedBodies = new Map<Group['body'], Group['body']>();
  private looks: ReadonlyMap<string, GroupLook> = new Map();

  constructor(private readonly device: GPUDevice) {}

  setScene(scene: Scene): void {
    this.release();
    this.scene = scene;
    this.version++;
    const bodies = new Map<Group['body'], number>();
    let [beads, places] = [0, 0];
    for (const group of scene.groups) {
      if (!bodies.has(group.body)) {
        bodies.set(group.body, beads);
        beads += group.body.parts.length;
      }
      this.stored.set(group.key, {
        group,
        index: this.stored.size,
        bead: bodies.get(group.body)!,
        place: places,
        places: group.places,
      });
      places += group.places.length / PLACE;
    }
    const all = new Float32Array(4 * Math.max(1, beads));
    for (const [body, first] of bodies) {
      all.set(body.beads, 4 * first);
      // The part goes in with the radius, which is always below 100.
      body.parts.forEach((part, i) => (all[4 * (first + i) + 3]! += 100 * part));
    }
    this.beads = this.buffer(all.byteLength, GPUBufferUsage.STORAGE);
    this.device.queue.writeBuffer(this.beads, 0, all);
    // The jostling may be worked out on the card, which writes here and is read back for picking.
    this.places = this.buffer(
      4 * PLACE * Math.max(1, places),
      GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC,
    );
    this.groups = this.buffer(GROUP_STEP * Math.max(1, this.stored.size), GPUBufferUsage.UNIFORM);
    for (const group of scene.groups) this.setPlaces(group.key, group.places);
    this.writeLooks();
  }

  /** Where a group's copies begin among all the places, or null if it has none here. */
  slotOf(key: string): number | null {
    return this.stored.get(key)?.place ?? null;
  }

  /** Places that are already on the card: only the copy that picking reads is kept up to date. */
  notePlaces(key: string, places: Float32Array): void {
    const stored = this.stored.get(key);
    if (stored && places.length === stored.group.places.length) stored.places = places;
  }

  setPlaces(key: string, places: Float32Array): void {
    const stored = this.stored.get(key);
    if (!stored || !this.places || places.length !== stored.group.places.length) return;
    stored.places = places;
    if (places.length === 0) return;
    this.device.queue.writeBuffer(
      this.places,
      4 * PLACE * stored.place,
      places as Float32Array<ArrayBuffer>,
    );
  }

  setBeads(key: string, beads: Float32Array): void {
    const stored = this.stored.get(key);
    if (!stored || !this.beads || beads.length !== stored.group.body.beads.length || !beads.length)
      return;
    const body = stored.group.body;
    const packed = new Float32Array(beads);
    let reach = body.reach;
    // Match the layout used by setScene. The GPU stores the part in the radius slot.
    body.parts.forEach((part, i) => {
      const at = 4 * i;
      const radius = beads[at + 3]!;
      if (radius > 0)
        reach = Math.max(reach, Math.hypot(beads[at]!, beads[at + 1]!, beads[at + 2]!) + radius);
      packed[at + 3]! += 100 * part;
    });
    this.updatedBodies.set(body, { ...body, beads, reach });
    this.device.queue.writeBuffer(this.beads, 16 * stored.bead, packed);
  }

  setLooks(looks: ReadonlyMap<string, GroupLook>): void {
    this.looks = looks;
    this.writeLooks();
  }

  isShown(key: string): boolean {
    return this.looks.get(key)?.shown !== 'no';
  }

  /** Whether it is more than a grey shape in the background. */
  isClear(key: string): boolean {
    return (this.looks.get(key)?.shown ?? 'yes') === 'yes';
  }

  draw(pass: GPURenderPassEncoder, own: GPUBindGroup): void {
    for (const { group, index } of this.stored.values()) {
      const copies = group.places.length / PLACE;
      if (copies === 0 || !this.isShown(group.key)) continue;
      pass.setBindGroup(1, own, [GROUP_STEP * index]);
      pass.draw(4, copies * group.body.parts.length);
    }
  }

  /** Where a copy is now, or null if there is no such copy. */
  placeOf(key: string, index: number): Vec3 | null {
    const at = this.stored.get(key)?.places.subarray(PLACE * index, PLACE * index + 3);
    return at?.length === 3 ? [at[0]!, at[1]!, at[2]!] : null;
  }

  /** The groups as they are now. */
  current(): Group[] {
    return [...this.stored.values()].map(({ group, places }) => ({
      ...group,
      body: this.updatedBodies.get(group.body) ?? group.body,
      places,
    }));
  }

  get uniformSize(): number {
    return GROUP_SIZE;
  }

  dispose(): void {
    this.release();
  }

  private writeLooks(): void {
    if (!this.groups) return;
    for (const { group, index, bead, place } of this.stored.values()) {
      const data = new ArrayBuffer(GROUP_SIZE);
      const look = this.looks.get(group.key);
      new Uint32Array(data, 0, 6).set([
        bead,
        group.body.parts.length,
        place,
        look?.shown === 'faint' ? 1 : 0,
        // Below what single copies begin with, and not zero.
        group.joined ? 1 + index : 0,
        cutsByBead(group.body.reach) ? 1 : 0,
      ]);
      new Uint32Array(data)[7] = (group.crowd ? 1 : 0) + 2 * FRONT[group.front];
      const numbers = new Float32Array(data);
      numbers[6] = group.tremble;
      for (let i = 0; i < 16; i++) {
        numbers.set([...(look?.colors[i] ?? [0.6, 0.6, 0.6]), look?.own ? 1 : 0], 8 + 4 * i);
      }
      this.device.queue.writeBuffer(this.groups, GROUP_STEP * index, data);
    }
  }

  private buffer(size: number, usage: number): GPUBuffer {
    return this.device.createBuffer({ size, usage: usage | GPUBufferUsage.COPY_DST });
  }

  private release(): void {
    this.beads?.destroy();
    this.places?.destroy();
    this.groups?.destroy();
    this.beads = this.places = this.groups = null;
    this.stored.clear();
    this.updatedBodies.clear();
    this.scene = null;
  }
}
