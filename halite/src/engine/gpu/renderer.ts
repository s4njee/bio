import { about, eyeView, invert, mix, multiply, project, rotate, START_VIEW } from '../camera';
import { listen } from '../controls';
import { pickBall, rayFor } from '../picking';
import {
  type Color,
  DEFAULT_LOOK,
  type Engine,
  type EngineEvents,
  type Hit,
  type ImageOptions,
  type Look,
  type Scene,
  type Vec3,
  type View,
  type Stereo,
} from '../types';
import { openDevice } from './device';
import { framesOf, Pane, rgb } from './pane';
import { createPipelines, type Pipelines } from './pipelines';

/** The labels of more atoms than this would hide the picture. */
const MOST_LABELS = 400;
export async function createRenderer(
  host: HTMLElement,
  events: EngineEvents = {},
): Promise<Engine> {
  const device = await openDevice();
  const pipelines = await createPipelines(device);
  return new Renderer(host, device, pipelines, events);
}

/** In pixels. Eyes can’t turn outwards, so the middles can’t be farther apart than they are. */
const BETWEEN_EYES = 235;
/** After this many slow frames something is left out, and after so many quick ones it is back. */
const SLOW = 12;
const QUICK = 60;

class Renderer implements Engine {
  private readonly canvas = document.createElement('canvas');
  private readonly overlay = document.createElement('div');
  private readonly context: GPUCanvasContext;
  private readonly format = navigator.gpu.getPreferredCanvasFormat();
  private readonly panes: Pane[] = [];
  private readonly watching: ResizeObserver;
  private readonly unlisten: () => void;
  private labels: HTMLElement[][] = [];
  private view = START_VIEW;
  private look: Look = DEFAULT_LOOK;
  private given: readonly Scene[] = [];
  /** One for each pane. In stereo, both are the same. */
  private scenes: readonly Scene[] = [];
  private shows: GPUBuffer[] = [];
  private request = 0;
  private lost = false;
  private journey: { from: View; to: View; start: number; ms: number } | null = null;
  private rocking: { start: number; angle: number } | null = null;
  private hovered: string | null = null;
  private waiting: (() => void)[] = [];
  private lastFrame = 0;
  /** Another crystal is in focus at once. */
  private isNew = true;
  /**
   * What to leave out while things move, when the device is slow: 1 puts fewer frames together, and
   * 2 also makes the blur of the lens and the shadows of the lamp grainier.
   */
  private left = 0;
  /** Where it has been too slow already. It isn't tried again, or the picture would flicker. */
  private least = 0;
  private wasBack = false;
  private slowFrames = 0;
  private quickFrames = 0;
  frameTime = 16;

  constructor(
    private readonly host: HTMLElement,
    private readonly device: GPUDevice,
    private readonly pipelines: Pipelines,
    private readonly events: EngineEvents,
  ) {
    this.context = this.canvas.getContext('webgpu') as unknown as GPUCanvasContext;
    this.context.configure({ device, format: this.format, alphaMode: 'premultiplied' });
    this.overlay.className = 'scene-labels';
    this.overlay.setAttribute('aria-hidden', 'true');
    host.append(this.canvas, this.overlay);
    void device.lost.then(({ reason, message }) => {
      if (this.lost || reason === 'destroyed') return;
      this.lost = true;
      cancelAnimationFrame(this.request);
      events.onLost?.(message);
    });
    this.watching = new ResizeObserver(() => {
      this.refresh();
      events.onResize?.();
    });
    this.watching.observe(host);
    this.unlisten = listen(this.canvas, {
      start: () => this.stopMoving(),
      turn: (right, down, roll) => this.turn(right, down, roll),
      move: (right, down) => this.move(right, down),
      zoom: (factor, x, y) => this.zoomAt(factor, x, y),
      hover: (x, y) => this.hover(x, y),
      leave: () => this.setHovered(null, 0, 0),
      click: (event) => events.onClick?.(this.pick(event.clientX, event.clientY), event),
      doubleClick: ({ clientX, clientY }) => events.onDoubleClick?.(this.pick(clientX, clientY)),
      menu: (x, y) => events.onMenu?.(this.pick(x, y), x, y),
    });
  }

  setScenes(scenes: readonly Scene[], { grow = false } = {}): void {
    if (this.lost) return;
    this.given = scenes;
    this.arrange(grow);
  }

  private arrange(grow: boolean): void {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const [only] = this.given;
    const scenes = this.stereo === 'off' ? this.given : [only!, only!];
    this.scenes = scenes;
    while (this.panes.length > scenes.length) this.panes.pop()!.dispose();
    scenes.forEach((scene, i) => {
      this.panes[i] ??= new Pane(this.device, this.pipelines);
      if (this.panes[i].scene === scene) return;
      const before = this.panes[i].scene;
      this.panes[i].setScene(scene, grow && !still);
      if (!before || !this.panes[i].isMoving) this.isNew = true;
    });
    this.makeLabels();
    this.refresh();
  }

  setLook(look: Look): void {
    const before = this.stereo;
    if (look.lens !== this.look.lens || look.lamp !== this.look.lamp) this.least = 0;
    this.look = look;
    if (this.stereo === before) this.refresh();
    else if (!this.lost) this.arrange(false);
  }

  private get stereo(): Stereo {
    return this.given.length === 1 ? this.look.stereo : 'off';
  }

  /** The view of one pane. */
  private viewOf(pane: number): View {
    return eyeView(this.view, this.stereo, pane);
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

  fitted(): View {
    const { width, height } = this.paneSize();
    const radius = Math.max(1, ...this.scenes.map((scene) => scene.radius));
    // The narrower side has to hold all of it.
    const space = Math.min(1, width / Math.max(1, height));
    return { ...this.getView(), offset: [0, 0, 0], height: (2.12 * radius) / space };
  }

  turn(right: number, down: number, roll = 0): void {
    this.journey = null;
    const by = multiply(
      about([0, 0, 1], roll),
      multiply(about([1, 0, 0], down), about([0, 1, 0], right)),
    );
    this.view = { ...this.view, rotation: multiply(by, this.view.rotation) };
    this.viewChanged();
  }

  zoom(factor: number): void {
    const to = this.getView();
    this.setView({ height: this.limited(to.height * factor) }, 160);
  }

  rock(on: boolean): void {
    this.rocking = on ? { start: performance.now(), angle: 0 } : null;
    this.refresh();
  }

  pick(x: number, y: number): Hit | null {
    const box = this.canvas.getBoundingClientRect();
    const pane = this.paneAt(x - box.left);
    const scene = this.scenes[pane];
    if (!scene) return null;
    const { width, height } = this.paneSize();
    const ray = rayFor(
      this.viewOf(pane),
      scene.centre,
      this.look.perspective,
      (x - box.left - (pane + 0.5) * width) / (height / 2),
      -(y - box.top - height / 2) / (height / 2),
    );
    const ball = pickBall(scene, ray);
    return ball && { pane: this.stereo === 'off' ? pane : 0, key: ball.key };
  }

  async image({ width, height, background }: ImageOptions, pane = 0): Promise<ImageData> {
    const scene = this.scenes[pane];
    if (!scene) return new ImageData(width, height);
    const one = new Pane(this.device, this.pipelines);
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
    const show = this.showBuffer();
    try {
      one.setScene(scene, false);
      const look = { ...this.look, background: background ?? this.look.background };
      const ratio = Math.max(1, height / Math.max(1, this.paneSize().height));
      for (let i = 0; i < framesOf(look); i++) {
        const encoder = this.device.createCommandEncoder();
        one.draw(encoder, this.view, look, width, height, ratio);
        this.device.queue.submit([encoder.finish()]);
      }
      const encoder = this.device.createCommandEncoder();
      const pass = encoder.beginRenderPass({
        colorAttachments: [{ view: target.createView(), loadOp: 'clear', storeOp: 'store' }],
      });
      this.show(pass, one, show, 'rgba8unorm', 0, background);
      pass.end();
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
      // Pictures want colours that aren't dimmed where they are clear.
      for (let i = 0; i < data.length; i += 4) {
        const alpha = data[i + 3]!;
        if (alpha === 0 || alpha === 255) continue;
        for (let k = 0; k < 3; k++) data[i + k] = (data[i + k]! * 255) / alpha;
      }
      return new ImageData(data, width, height);
    } finally {
      one.dispose();
      target.destroy();
      copy.destroy();
      show.destroy();
    }
  }

  labelsIn(width: number, height: number, pane = 0) {
    const scene = this.scenes[pane];
    if (!scene) return [];
    return scene.labels.flatMap(({ text, position, radius = 0 }) => {
      const p = project(this.view, scene.centre, this.look.perspective, height, position);
      const hidden = this.isHidden(this.view, scene, position, radius);
      return hidden ? [] : [{ text, x: width / 2 + p.x, y: height / 2 + p.y }];
    });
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
    this.panes.forEach((pane) => pane.dispose());
    this.device.destroy();
    this.canvas.remove();
    this.overlay.remove();
  }

  // ── Moving ───────────────────────────────────────────────────────────────

  private limited(height: number): number {
    const radius = Math.max(1, ...this.scenes.map((scene) => scene.radius));
    return Math.min(30 * radius, Math.max(1.5, height));
  }

  private stopMoving(): void {
    if (this.journey) this.view = this.current(performance.now());
    this.journey = null;
  }

  private move(right: number, down: number): void {
    this.journey = null;
    const { height } = this.paneSize();
    const scale = this.view.height / Math.max(1, height);
    const by = rotate(invert(this.view.rotation), [-right * scale, down * scale, 0]);
    const { offset } = this.view;
    this.view = { ...this.view, offset: [offset[0] + by[0], offset[1] + by[1], offset[2] + by[2]] };
    this.viewChanged();
  }

  /** What is under the pointer stays there. */
  private zoomAt(factor: number, x: number, y: number): void {
    this.journey = null;
    const box = this.canvas.getBoundingClientRect();
    const { width, height } = this.paneSize();
    const pane = this.paneAt(x - box.left);
    const next = this.limited(this.view.height * factor);
    const change = this.view.height - next;
    const px = (x - box.left - (pane + 0.5) * width) / Math.max(1, height);
    const py = (y - box.top - height / 2) / Math.max(1, height);
    const by = rotate(invert(this.view.rotation), [px * change, -py * change, 0]);
    const { offset } = this.view;
    this.view = {
      ...this.view,
      height: next,
      offset: [offset[0] + by[0], offset[1] + by[1], offset[2] + by[2]],
    };
    this.viewChanged();
  }

  private current(now: number): View {
    if (!this.journey) return this.view;
    const t = Math.min(1, (now - this.journey.start) / this.journey.ms);
    return mix(this.journey.from, this.journey.to, t * t * (3 - 2 * t));
  }

  private viewChanged(): void {
    this.refresh();
    this.events.onView?.(this.view);
  }

  private hover(x: number, y: number): void {
    this.setHovered(this.pick(x, y), x, y);
  }

  private setHovered(hit: Hit | null, x: number, y: number): void {
    const key = hit && `${hit.pane}|${hit.key}`;
    if (key === null && this.hovered === null) return;
    this.hovered = key;
    this.canvas.style.cursor = hit ? 'pointer' : '';
    this.events.onHover?.(hit, x, y);
  }

  // ── Drawing ──────────────────────────────────────────────────────────────

  private paneSize(): { width: number; height: number } {
    const width = this.host.clientWidth / Math.max(1, this.scenes.length);
    return {
      width: this.stereo === 'parallel' ? Math.min(BETWEEN_EYES, width) : width,
      height: this.host.clientHeight,
    };
  }

  private paneAt(x: number): number {
    const { width } = this.paneSize();
    return Math.max(0, Math.min(this.scenes.length - 1, Math.floor(x / Math.max(1, width))));
  }

  /** Start the picture again, because something in it changed. */
  private refresh(): void {
    this.panes.forEach((pane) => (pane.frames = 0));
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
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let moving = this.panes.some((pane) => pane.isMoving);
    if (this.journey) {
      const { to, start, ms } = this.journey;
      moving = true;
      this.view = this.current(now);
      if (now - start >= ms) {
        this.view = to;
        this.journey = null;
      }
      this.events.onView?.(this.view);
    }
    if (this.rocking) {
      const angle = 0.2 * Math.sin((now - this.rocking.start) / 1600);
      const by = about([0, 1, 0], angle - this.rocking.angle);
      this.rocking.angle = angle;
      this.view = { ...this.view, rotation: multiply(by, this.view.rotation) };
      moving = true;
      this.events.onView?.(this.view);
    }
    if (moving) this.panes.forEach((pane) => (pane.frames = 0));

    const passed = now - this.lastFrame;
    this.lastFrame = now;
    if (passed > 0 && passed < 250) {
      this.frameTime += 0.1 * (passed - this.frameTime);
      this.slowFrames = this.frameTime > 24 ? this.slowFrames + 1 : 0;
      this.quickFrames = this.frameTime < 18 ? this.quickFrames + 1 : 0;
      if (this.slowFrames > SLOW && this.left < 2) {
        this.left++;
        if (this.wasBack) this.least = this.left;
        this.slowFrames = 0;
      } else if (this.quickFrames > QUICK && this.left > this.least) {
        this.left--;
        this.wasBack = true;
        this.quickFrames = 0;
      }
    }

    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const { width, height } = this.paneSize();
    const inset = `0 ${(this.host.clientWidth - width * this.panes.length) / 2}px`;
    if (this.canvas.style.inset !== inset) {
      this.canvas.style.inset = inset;
      this.canvas.style.position = 'absolute';
      this.overlay.style.inset = inset;
      this.canvas.style.width = `${width * this.panes.length}px`;
    }
    const w = Math.max(1, Math.round(width * ratio));
    const h = Math.max(1, Math.round(height * ratio));
    if (this.canvas.width !== w * this.panes.length || this.canvas.height !== h) {
      this.canvas.width = Math.max(1, w * this.panes.length);
      this.canvas.height = h;
      this.panes.forEach((pane) => (pane.frames = 0));
    }
    if (this.panes.length > 0 && width >= 1 && height >= 1) {
      const first = this.panes[0]!.frames === 0;
      const frames = framesOf(this.look);
      const pull = still || this.isNew ? 1 : 1 - Math.exp(-Math.min(100, passed) / 90);
      this.isNew = false;
      for (let i = 0; i < (this.left > 0 ? 1 : 2); i++) {
        // Each frame has its own numbers, and those are written before what is submitted next.
        const one = this.device.createCommandEncoder();
        this.panes.forEach((pane, k) => {
          if (pane.frames >= frames) return;
          pane.draw(one, this.viewOf(k), this.look, w, h, ratio, {
            moving: moving || first,
            pull,
            quick: this.left === 2,
          });
        });
        this.device.queue.submit([one.finish()]);
      }
      this.present(w);
      if (first || moving) this.placeLabels();
    }

    const finished =
      !moving &&
      !this.panes.some((pane) => pane.isMoving) &&
      this.panes.every(({ frames }) => frames >= framesOf(this.look));
    if (finished || this.panes.length === 0) this.waiting.splice(0).forEach((resolve) => resolve());
    else this.schedule();
  }

  private present(width: number): void {
    const encoder = this.device.createCommandEncoder();
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        { view: this.context.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store' },
      ],
    });
    this.panes.forEach((pane, i) => {
      const height = this.canvas.height;
      pass.setViewport(i * width, 0, width, height, 0, 1);
      pass.setScissorRect(i * width, 0, width, height);
      this.shows[i] ??= this.showBuffer();
      this.show(pass, pane, this.shows[i], this.format, i * width, this.look.background);
    });
    pass.end();
    this.device.queue.submit([encoder.finish()]);
  }

  private showBuffer(): GPUBuffer {
    return this.device.createBuffer({
      size: 32,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
  }

  private show(
    pass: GPURenderPassEncoder,
    pane: Pane,
    buffer: GPUBuffer,
    format: GPUTextureFormat,
    x: number,
    background: Color | null,
  ): void {
    if (!pane.picture) return;
    const color = background === null ? [0, 0, 0, 0] : [...rgb(background), 1];
    this.device.queue.writeBuffer(
      buffer,
      0,
      new Float32Array([...color, x, 0, Math.max(1, pane.weight), 0]),
    );
    const pipeline = this.pipelines.show(format);
    pass.setPipeline(pipeline);
    pass.setBindGroup(
      0,
      this.device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: pane.picture.createView() },
          { binding: 1, resource: { buffer } },
        ],
      }),
    );
    pass.draw(3);
  }

  // ── Labels ───────────────────────────────────────────────────────────────

  private makeLabels(): void {
    this.overlay.replaceChildren();
    this.labels = this.scenes.map((scene) =>
      scene.labels.slice(0, MOST_LABELS).map(({ text, kind }) => {
        const label = document.createElement('span');
        label.textContent = text;
        if (kind) label.className = kind;
        this.overlay.append(label);
        return label;
      }),
    );
  }

  private placeLabels(): void {
    const { width, height } = this.paneSize();
    this.scenes.forEach((scene, i) => {
      const view = this.viewOf(i);
      this.labels[i]?.forEach((label, k) => {
        const { position, radius = 0 } = scene.labels[k]!;
        const p = project(view, scene.centre, this.look.perspective, height, position);
        const [x, y] = [(i + 0.5) * width + p.x, height / 2 + p.y];
        const outside = x < i * width || x > (i + 1) * width || y < 0 || y > height;
        const visible = !outside && !this.isHidden(view, scene, position, radius);
        label.style.opacity = visible ? '1' : '0';
        label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
      });
    });
  }

  /** Whether a ball is between the viewer and a place. */
  private isHidden(view: View, scene: Scene, position: Vec3, radius: number): boolean {
    if (scene.balls.length * scene.labels.length > 1_500_000) return false;
    const back = invert(view.rotation);
    const p = project(view, scene.centre, this.look.perspective, 2, position);
    const ray = this.look.perspective
      ? rayFor(view, scene.centre, true, p.x, -p.y)
      : { origin: position, direction: rotate(back, [0, 0, 1]) };
    if (this.look.perspective) {
      const ball = pickBall(scene, ray);
      if (!ball) return false;
      const far = (q: Vec3) => Math.hypot(...q.map((x, i) => x - ray.origin[i]!));
      return far(ball.position) < far(position) - radius - 0.3;
    }
    return scene.balls.some((ball) => {
      if ((ball.alpha ?? 1) < 0.6) return false;
      const d: Vec3 = [
        ball.position[0] - position[0],
        ball.position[1] - position[1],
        ball.position[2] - position[2],
      ];
      const ahead = d[0] * ray.direction[0] + d[1] * ray.direction[1] + d[2] * ray.direction[2];
      if (ahead <= radius + 0.05) return false;
      return d[0] ** 2 + d[1] ** 2 + d[2] ** 2 - ahead ** 2 < (0.9 * ball.radius) ** 2;
    });
  }
}
