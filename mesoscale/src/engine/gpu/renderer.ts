import {
  about,
  clearAt,
  cutAt,
  DISTANCE,
  invert,
  mix,
  multiply,
  rotate,
  seenFrom,
} from '../camera';
import { listen } from '../controls';
import { meet, pick, rayFor } from '../picking';
import type { Card, Engine, EngineEvents, GroupLook, Hit, Look, Scene, View } from '../types';
import { openDevice } from './device';
import { FRAMES, lampOf, type Moment, Pane } from './pane';
import { createPipelines, type Pipelines } from './pipelines';
import { Store } from './store';

export async function createRenderer(
  host: HTMLElement,
  events: EngineEvents = {},
): Promise<Engine> {
  const device = await openDevice();
  const pipelines = await createPipelines(device);
  return new Renderer(host, device, pipelines, events);
}

/** Pixels for each pixel of the page while things move. Slow cards get fewer. */
const DENSITIES = [0.6, 0.8, 1, 1.4, 2];
/** How long after the last movement the picture gets its full number of pixels, in milliseconds. */
const REST = 180;
/** Where the lens looks for what is in the middle of the picture, in halves of its height. */
const MIDDLE = [-0.12, 0, 0.12].flatMap((x) => [-0.12, 0, 0.12].map((y) => [x, y] as const));

class Renderer implements Engine {
  frameTime = 16;
  private readonly canvas = document.createElement('canvas');
  private readonly context: GPUCanvasContext;
  private readonly format = navigator.gpu.getPreferredCanvasFormat();
  private readonly store: Store;
  private readonly pane: Pane;
  private readonly shown: GPUBuffer;
  private readonly sampler: GPUSampler;
  private readonly watching: ResizeObserver;
  private readonly unlisten: () => void;
  private view = seenFrom(0, 0, 100);
  private look: Look = {
    style: 'dark',
    outlines: true,
    shadows: true,
    lamp: false,
    daylight: 0,
    lens: false,
    background: [0, 0, 0],
    cut: 1,
    clear: 0,
  };
  private marked: Hit | null = null;
  private running = false;
  private time = 0;
  private request = 0;
  private lost = false;
  private journey: { from: View; to: View; start: number; ms: number } | null = null;
  private hovering = false;
  private flat = false;
  private pointer: { x: number; y: number } | null = null;
  private waiting: (() => void)[] = [];
  private lastFrame = 0;
  private movedAt = 0;
  private density = 3;
  private densest = DENSITIES.length - 1;
  private goodSince = 0;
  /** How far behind the middle of the picture things are sharp. It glides to where it should be. */
  private focus = 0;
  /** How far away what stands in the middle is, at each of the places in MIDDLE. */
  private seen: (number | null)[] = [];
  /** How many of those were looked at since something changed. */
  private looked = 0;
  private turnOf = 0;

  constructor(
    private readonly host: HTMLElement,
    private readonly device: GPUDevice,
    private readonly pipelines: Pipelines,
    private readonly events: EngineEvents,
  ) {
    this.canvas.style.cssText =
      'position:absolute;inset:0;width:100%;height:100%;touch-action:none';
    host.append(this.canvas);
    this.context = this.canvas.getContext('webgpu') as GPUCanvasContext;
    this.context.configure({ device, format: this.format, alphaMode: 'premultiplied' });
    this.store = new Store(device);
    this.pane = new Pane(device, pipelines, this.store);
    this.shown = this.showBuffer();
    this.sampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
    this.watching = new ResizeObserver(() => {
      this.refresh();
      events.onResize?.();
    });
    this.watching.observe(host);
    void device.lost.then(({ reason, message }) => {
      if (this.lost || reason === 'destroyed') return;
      this.lost = true;
      events.onLost?.(message);
    });
    this.unlisten = listen(
      this.canvas,
      {
        start: () => this.stopMoving(),
        turn: (right, down, roll) => this.turn(right, down, roll),
        move: (right, down) => this.move(right, down),
        zoom: (factor, x, y) => this.zoomAt(factor, x, y),
        hover: (x, y) => {
          this.pointer = { x, y };
          this.schedule();
        },
        leave: () => {
          this.pointer = null;
          this.setHovered(null, 0, 0);
        },
        click: (event) => events.onClick?.(this.pick(event.clientX, event.clientY), event),
        doubleClick: (event) => events.onDoubleClick?.(this.pick(event.clientX, event.clientY)),
        menu: () => undefined,
      },
      () => this.flat,
    );
  }

  get width(): number {
    return this.host.clientWidth;
  }
  get height(): number {
    return this.host.clientHeight;
  }

  setScene(scene: Scene): void {
    if (this.lost) return;
    this.marked = null;
    this.store.setScene(scene);
    this.seen = [];
    this.refresh();
  }

  setPlaces(group: string, places: Float32Array): void {
    if (this.lost) return;
    this.store.setPlaces(group, places);
    this.refresh();
  }

  notePlaces(group: string, places: Float32Array): void {
    if (this.lost) return;
    this.store.notePlaces(group, places);
    this.refresh();
  }

  card(): Card | null {
    const { places } = this.store;
    if (this.lost || !places) return null;
    return { device: this.device, places, slotOf: (group) => this.store.slotOf(group) };
  }

  setBeads(group: string, beads: Float32Array): void {
    if (this.lost) return;
    this.store.setBeads(group, beads);
    this.refresh();
  }

  setLooks(looks: ReadonlyMap<string, GroupLook>): void {
    if (this.lost) return;
    this.store.setLooks(looks);
    this.refresh();
  }

  setLook(look: Look): void {
    this.look = look;
    this.refresh();
  }

  mark(hit: Hit | null): void {
    if (hit?.group === this.marked?.group && hit?.index === this.marked?.index) return;
    this.marked = hit;
    this.refresh();
  }

  run(on: boolean): void {
    this.running = on;
    this.refresh();
  }

  getView = (): View => this.journey?.to ?? this.view;

  setView(view: Partial<View>, ms = 0): void {
    const to = { ...this.getView(), ...view };
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (ms <= 0 || still) {
      this.journey = null;
      this.view = to;
    } else this.journey = { from: this.view, to, start: performance.now(), ms };
    this.viewChanged();
  }

  setFlat(on: boolean): void {
    this.flat = on;
  }

  turn(right: number, down: number, roll = 0): void {
    if (this.flat) return;
    this.journey = null;
    const by = multiply(
      about([0, 0, 1], roll),
      multiply(about([1, 0, 0], down), about([0, 1, 0], right)),
    );
    this.view = { ...this.view, rotation: multiply(by, this.view.rotation) };
    this.viewChanged();
  }

  zoom(factor: number): void {
    this.setView({ height: this.limited(this.getView().height * factor) }, 160);
  }

  pick(x: number, y: number): Hit | null {
    const { scene } = this.store;
    if (!scene) return null;
    const box = this.canvas.getBoundingClientRect();
    const half = box.height / 2;
    const ray = rayFor(
      this.view,
      (x - box.left - box.width / 2) / half,
      -(y - box.top - half) / half,
    );
    const { view, look } = this;
    const limit = clearAt(look.clear, view, scene.size);
    const towards = rotate(invert(view.rotation), [0, 0, 1]);
    const { offset } = view;
    return pick(
      this.store.current(),
      ({ key }) => this.store.isClear(key),
      ray,
      cutAt(look.cut, scene.size[2]),
      (px, py, pz) =>
        towards[0] * (px - offset[0]) +
          towards[1] * (py - offset[1]) +
          towards[2] * (pz - offset[2]) >
        limit,
    );
  }

  async image(width: number, height: number): Promise<ImageData> {
    const pane = new Pane(this.device, this.pipelines, this.store);
    const target = this.device.createTexture({
      size: [width, height],
      format: 'rgba8unorm',
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
    });
    const row = Math.ceil((4 * width) / 256) * 256;
    const copy = this.device.createBuffer({
      size: row * height,
      usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
    });
    const shown = this.showBuffer();
    try {
      const ratio = Math.max(1, height / Math.max(1, this.height));
      for (let i = 0; i < FRAMES; i++) {
        const encoder = this.device.createCommandEncoder();
        pane.draw(encoder, this.moment(ratio, false), width, height);
        this.device.queue.submit([encoder.finish()]);
      }
      const encoder = this.device.createCommandEncoder();
      this.show(encoder, pane, shown, target.createView(), 'rgba8unorm', width, height, ratio);
      encoder.copyTextureToBuffer({ texture: target }, { buffer: copy, bytesPerRow: row }, [
        width,
        height,
      ]);
      this.device.queue.submit([encoder.finish()]);
      await copy.mapAsync(GPUMapMode.READ);
      const from = new Uint8Array(copy.getMappedRange());
      const data = new Uint8ClampedArray(4 * width * height);
      for (let y = 0; y < height; y++) {
        data.set(from.subarray(row * y, row * y + 4 * width), 4 * width * y);
      }
      return new ImageData(data, width, height);
    } finally {
      pane.dispose();
      target.destroy();
      copy.destroy();
      shown.destroy();
    }
  }

  settled(): Promise<void> {
    return new Promise((resolve) => {
      this.waiting.push(resolve);
      this.schedule();
    });
  }

  dispose(): void {
    this.lost = true;
    cancelAnimationFrame(this.request);
    this.watching.disconnect();
    this.unlisten();
    this.pane.dispose();
    this.store.dispose();
    this.device.destroy();
    this.canvas.remove();
  }

  // ── Moving ───────────────────────────────────────────────────────────────

  private limited(height: number): number {
    const size = Math.max(50, ...(this.store.scene?.size ?? []));
    return Math.min(4 * size, Math.max(3, height));
  }

  private stopMoving(): void {
    if (this.journey) this.view = this.current(performance.now());
    this.journey = null;
  }

  private shift(x: number, y: number): View {
    const by = rotate(invert(this.view.rotation), [x, y, 0]);
    const { offset } = this.view;
    return { ...this.view, offset: [offset[0] + by[0], offset[1] + by[1], offset[2] + by[2]] };
  }

  private move(right: number, down: number): void {
    this.journey = null;
    const scale = this.view.height / Math.max(1, this.height);
    this.view = this.shift(-right * scale, down * scale);
    this.viewChanged();
  }

  /** What is under the pointer stays there. */
  private zoomAt(factor: number, x: number, y: number): void {
    this.journey = null;
    const box = this.canvas.getBoundingClientRect();
    const next = this.limited(this.view.height * factor);
    const change = (this.view.height - next) / Math.max(1, box.height);
    const right = x - box.left - box.width / 2;
    const down = y - box.top - box.height / 2;
    this.view = { ...this.shift(right * change, -down * change), height: next };
    this.viewChanged();
  }

  private current(now: number): View {
    if (!this.journey) return this.view;
    const t = Math.min(1, (now - this.journey.start) / this.journey.ms);
    return mix(this.journey.from, this.journey.to, t * t * (3 - 2 * t));
  }

  private viewChanged(): void {
    this.movedAt = performance.now();
    this.refresh();
    this.events.onView?.(this.view);
  }

  private setHovered(hit: Hit | null, x: number, y: number): void {
    if (!hit && !this.hovering) return;
    this.hovering = hit !== null;
    this.canvas.style.cursor = hit ? 'pointer' : '';
    this.events.onHover?.(hit, x, y);
  }

  // ── Drawing ──────────────────────────────────────────────────────────────

  /** Start the picture again, because something in it changed. */
  private refresh(): void {
    this.pane.frames = 0;
    this.looked = 0;
    this.schedule();
  }

  private schedule(): void {
    if (this.request || this.lost) return;
    this.request = requestAnimationFrame((now) => {
      this.request = 0;
      this.frame(now);
    });
  }

  private frame(now: number): void {
    const passed = now - this.lastFrame;
    this.lastFrame = now;
    if (this.running) {
      this.time += Math.min(0.05, passed / 1000);
      this.events.onFrame?.(now);
      this.pane.frames = 0;
    }
    if (this.journey) {
      const { to, start, ms } = this.journey;
      this.view = this.current(now);
      this.movedAt = now;
      if (now - start >= ms) {
        this.view = to;
        this.journey = null;
      }
      this.pane.frames = 0;
      this.events.onView?.(this.view);
    }
    const isFocusing = this.refocus(passed);
    const moving = this.running || now - this.movedAt < REST;
    // One long wait may be a page that was hidden or a scene that was opened, so none counts for much.
    if (moving && passed > 0 && passed < 4000) this.adapt(Math.min(100, passed), now);

    const { width, height } = this;
    const screen = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(width * screen));
    const h = Math.max(1, Math.round(height * screen));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    if (this.store.scene && width >= 1 && height >= 1) {
      // A still picture gets sharper from frame to frame, so it needs no more than the screen has.
      const ratio = moving ? DENSITIES[this.density]! : screen;
      const encoder = this.device.createCommandEncoder();
      if (this.pane.frames < FRAMES) {
        this.pane.draw(
          encoder,
          this.moment(ratio, moving),
          Math.max(1, Math.round(width * ratio)),
          Math.max(1, Math.round(height * ratio)),
        );
      }
      const view = this.context.getCurrentTexture().createView();
      this.show(encoder, this.pane, this.shown, view, this.format, w, h, screen);
      this.device.queue.submit([encoder.finish()]);
    }
    if (this.pointer) {
      const { x, y } = this.pointer;
      // While things move, what is under a pointer that rests changes too.
      if (!this.running) this.pointer = null;
      this.setHovered(this.pick(x, y), x, y);
    }
    const finished = !moving && !isFocusing && this.pane.frames >= FRAMES;
    if (finished || !this.store.scene) this.waiting.splice(0).forEach((resolve) => resolve());
    else this.schedule();
  }

  /** Brings the lens nearer to where it should be sharp. Says whether it still has a way to go. */
  private refocus(passed: number): boolean {
    if (!this.look.lens) return false;
    const goal = this.sharpAt();
    const before = this.focus;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const near = Math.abs(goal - before) < 0.002 * this.view.height;
    this.focus =
      near || still
        ? goal
        : before +
          (goal - before) * (1 - Math.exp(-Math.min(100, passed) / (this.marked ? 140 : 350)));
    if (this.focus !== before) this.pane.frames = 0;
    return this.focus !== goal || (!this.marked && this.looked < MIDDLE.length);
  }

  /** As far behind the middle as the copy that is marked, or as what stands in the middle. */
  private sharpAt(): number {
    const { marked, view } = this;
    const at = marked && this.store.placeOf(marked.group, marked.index);
    if (!at) return this.behindMiddle();
    const [x, y, z] = view.offset;
    const behind = -rotate(view.rotation, [at[0] - x, at[1] - y, at[2] - z])[2];
    // Never at the viewer, or behind them.
    return Math.max(-0.8 * DISTANCE * view.height, behind);
  }

  /**
   * How far behind the middle that is which the scene is about. What only swims by doesn't count.
   * Looks at one place in each frame, because a large scene takes a while.
   */
  private behindMiddle(): number {
    const { view } = this;
    if (this.seen.length === 0) this.seen = MIDDLE.map((_, i) => this.distanceAt(i));
    else if (this.looked < MIDDLE.length) {
      const next = (this.turnOf + 1) % MIDDLE.length;
      this.turnOf = next;
      this.seen[next] = this.distanceAt(next);
      this.looked++;
    }
    const found = this.seen.filter((one) => one !== null).sort((a, b) => a - b);
    // One of them alone may have slipped through a gap.
    if (found.length < 3) return 0;
    const away = DISTANCE * view.height;
    const behind = found[found.length >> 1]! - away;
    if (behind <= 0) return Math.max(-0.8 * away, behind);
    // A little behind is the far side of something hollow. Much behind is what someone went close to.
    const t = Math.min(1, Math.max(0, (behind / view.height - 0.25) / 0.15));
    return behind * t * t * (3 - 2 * t);
  }

  private distanceAt(place: number): number | null {
    const { view, look, store } = this;
    if (!store.scene) return null;
    const met = meet(
      store.current(),
      ({ crowd, key }) => !crowd && store.isClear(key),
      rayFor(view, ...MIDDLE[place]!),
      cutAt(look.cut, store.scene.size[2]),
      () => false,
    );
    return met && met.distance;
  }

  /** Fewer pixels when frames come late, and more after a while without that. */
  private adapt(passed: number, now: number): void {
    this.frameTime += 0.08 * (passed - this.frameTime);
    if (this.frameTime > 24 && this.density > 0) {
      this.densest = this.density - 1;
      this.density--;
      this.frameTime = 16;
      this.goodSince = now;
    } else if (this.frameTime > 19) this.goodSince = now;
    else if (now - this.goodSince > 2500 && this.density < this.densest) {
      this.density++;
      this.goodSince = now;
    } else if (now - this.goodSince > 60_000) this.densest = DENSITIES.length - 1;
  }

  private moment(ratio: number, quick: boolean): Moment {
    const { view, look, time, marked, focus } = this;
    const group = marked && this.store.stored.get(marked.group);
    return {
      view,
      look,
      time,
      ratio,
      focus,
      quick,
      marked: group ? group.place + marked.index : -1,
    };
  }

  private showBuffer(): GPUBuffer {
    return this.device.createBuffer({
      size: 48,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
  }

  private show(
    encoder: GPUCommandEncoder,
    pane: Pane,
    buffer: GPUBuffer,
    view: GPUTextureView,
    format: GPUTextureFormat,
    width: number,
    height: number,
    ratio: number,
  ): void {
    if (!pane.picture) return;
    const { background, style } = this.look;
    this.device.queue.writeBuffer(
      buffer,
      0,
      new Float32Array([
        ...background,
        1,
        width,
        height,
        Math.max(1, pane.frames),
        style === 'painting' ? ratio : 0,
        style === 'microscope' ? ratio : 0,
        lampOf(this.look),
        0,
        0,
      ]),
    );
    const pipeline = this.pipelines.show(format);
    const pass = encoder.beginRenderPass({
      colorAttachments: [{ view, loadOp: 'clear', storeOp: 'store' }],
    });
    pass.setPipeline(pipeline);
    pass.setBindGroup(
      0,
      this.device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: pane.picture },
          { binding: 1, resource: { buffer } },
          { binding: 2, resource: this.sampler },
        ],
      }),
    );
    pass.draw(3);
    pass.end();
  }
}
