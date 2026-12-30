import { DISTANCE, rotate } from '../camera';
import { focusOf } from '../focus';
import { lampColor } from '../lamp';
import type { Look, Scene, Vec3, View } from '../types';
import { BALL_SIZE, COLOR, CORNER_SIZE, DEPTH, LIGHT, type Pipelines, ROD_SIZE } from './pipelines';

/** Frames that are put together when nothing moves. Each is moved by part of a pixel. */
export const FRAMES = 32;
/** Each frame looks through another place in the lens, so with one it takes more of them. */
const LENS_FRAMES = 64;
/** A blurred frame is the mean of many places already. */
const BLURRED = 3;
/** Half of the opening, by the distance of what is sharp: how fast things blur away from there. */
const OPENING = 0.024;
/** Of the opening, what each frame blurs by itself to fill the gaps between the frames. */
const GAPS = 0.2;

export const framesOf = ({ lens }: Look): number => (lens ? LENS_FRAMES : FRAMES);
/** How long new things take to grow in, in seconds. */
export const GROWING = 0.8;

const FRAME_SIZE = 272;

interface Targets {
  readonly width: number;
  readonly height: number;
  readonly color: GPUTexture;
  readonly normal: GPUTexture;
  readonly depth: GPUTexture;
  readonly light: GPUTexture;
  readonly blurred: GPUTexture;
  readonly sum: GPUTexture;
  readonly pictures: GPUBindGroup;
  readonly toBlur: GPUBindGroup;
  readonly toAdd: GPUBindGroup;
  readonly blurredToAdd: GPUBindGroup;
}

/** Things of one kind on the graphics card. */
interface Batch {
  readonly buffer: GPUBuffer | null;
  readonly count: number;
}
const NOTHING: Batch = { buffer: null, count: 0 };

/** Clear things have to be drawn from back to front, which depends on the view. */
interface Sorted {
  readonly data: Float32Array<ArrayBuffer>;
  /** Numbers that belong together, and a place for each. */
  readonly size: number;
  readonly places: readonly Vec3[];
  readonly buffer: GPUBuffer;
}

/** One scene in one part of the canvas. */
export class Pane {
  /** Frames that have been put together so far. */
  frames = 0;
  /** What the frames count for together. */
  weight = 0;
  scene: Scene | null = null;
  private targets: Targets | null = null;
  private readonly uniforms: GPUBuffer;
  private readonly frame: GPUBindGroup;
  private balls = NOTHING;
  private rods = NOTHING;
  private mesh = NOTHING;
  private clearBalls: Sorted | null = null;
  private clearRods: Sorted | null = null;
  private clearMesh: Sorted | null = null;
  private keys = new Set<string>();
  private changedAt = -1e9;
  private focus = 0;
  /** What the lens is focused on takes a moment to change, as in a camera. */
  private focusing = false;

  constructor(
    private readonly device: GPUDevice,
    private readonly pipelines: Pipelines,
  ) {
    this.uniforms = device.createBuffer({
      size: FRAME_SIZE,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    this.frame = device.createBindGroup({
      layout: pipelines.frame,
      entries: [{ binding: 0, resource: { buffer: this.uniforms } }],
    });
  }

  get isMoving(): boolean {
    return this.focusing || performance.now() - this.changedAt < 1000 * GROWING + 50;
  }

  setScene(scene: Scene, grow: boolean): void {
    const old = this.keys;
    this.keys = new Set([...scene.balls, ...scene.rods].map(({ key }) => key));
    // When everything is new there is nothing to grow out of.
    const grows = grow && old.size > 0 && [...this.keys].some((key) => old.has(key));
    const birth = (key: string, at: Vec3) => {
      if (!grows || old.has(key)) return -1;
      const d = Math.hypot(
        at[0] - scene.centre[0],
        at[1] - scene.centre[1],
        at[2] - scene.centre[2],
      );
      return Math.min(1, d / Math.max(1e-3, scene.radius));
    };
    if (grows) this.changedAt = performance.now();
    this.scene = scene;
    this.frames = 0;
    this.release();

    const solidBalls = scene.balls.filter(({ alpha = 1 }) => alpha >= 0.99);
    const clearBalls = scene.balls.filter(({ alpha = 1 }) => alpha < 0.99 && alpha > 0.004);
    const writeBalls = (balls: Scene['balls']) => {
      const data = new Float32Array(BALL_SIZE * balls.length);
      const words = new Uint32Array(data.buffer);
      balls.forEach((ball, i) => {
        const at = BALL_SIZE * i;
        data.set(ball.position, at);
        data[at + 3] = ball.radius;
        words[at + 4] = ball.color;
        words[at + 5] = ball.second ?? ball.color;
        data[at + 6] = ball.share ?? 0;
        data[at + 7] = ball.alpha ?? 1;
        data[at + 8] = ball.marked ? 1 : 0;
        data[at + 9] = birth(ball.key, ball.position);
        // What takes the ellipsoid to a ball of radius one. All zero for one that is round.
        ball.axes?.forEach((axis, k) => {
          const square = axis[0] ** 2 + axis[1] ** 2 + axis[2] ** 2;
          data.set(
            axis.map((x) => x / square),
            at + 10 + 3 * k,
          );
        });
      });
      return data;
    };
    this.balls = this.upload(writeBalls(solidBalls), solidBalls.length);
    this.clearBalls = this.uploadSorted(
      writeBalls(clearBalls),
      BALL_SIZE,
      clearBalls.map(({ position }) => position),
    );

    const between = (p: Vec3, q: Vec3): Vec3 => [
      (p[0] + q[0]) / 2,
      (p[1] + q[1]) / 2,
      (p[2] + q[2]) / 2,
    ];
    const solidRods = scene.rods.filter(({ alpha = 1 }) => alpha >= 0.99);
    const clearRods = scene.rods.filter(({ alpha = 1 }) => alpha < 0.99 && alpha > 0.004);
    const writeRods = (rods: Scene['rods']) => {
      const data = new Float32Array(ROD_SIZE * rods.length);
      const words = new Uint32Array(data.buffer);
      rods.forEach((rod, i) => {
        const at = ROD_SIZE * i;
        data.set(rod.from, at);
        data[at + 3] = rod.radius;
        data.set(rod.to, at + 4);
        data[at + 7] = birth(rod.key, between(rod.from, rod.to));
        words[at + 8] = rod.color;
        words[at + 9] = rod.toColor ?? rod.color;
        data[at + 10] = rod.alpha ?? 1;
        data[at + 11] = rod.dashes ?? 0;
      });
      return data;
    };
    this.rods = this.upload(writeRods(solidRods), solidRods.length);
    this.clearRods = this.uploadSorted(
      writeRods(clearRods),
      ROD_SIZE,
      clearRods.map(({ from, to }) => between(from, to)),
    );

    const solid = new MeshWriter();
    scene.tips.forEach((tip) => solid.tip(tip));
    const clear = new MeshWriter();
    for (const patch of scene.patches) (patch.alpha >= 0.99 ? solid : clear).patch(patch);
    this.mesh = this.upload(solid.data(), solid.corners);
    this.clearMesh = this.uploadSorted(clear.data(), 3 * CORNER_SIZE, clear.places);
  }

  /** Draw one more frame and add it to the others. */
  draw(
    encoder: GPUCommandEncoder,
    view: View,
    look: Look,
    width: number,
    height: number,
    ratio: number,
    /**
     * Whether the next frame will show something else, how far the focus may go in this one, and
     * whether to be quicker and grainier while things move.
     */
    { moving = false, pull = 1, quick = false } = {},
  ) {
    if (!this.scene || width < 1 || height < 1) return;
    const targets = this.sized(width, height);
    if (this.frames === 0 && look.lens)
      this.turnFocus(this.scene, view, look, width / height, pull);
    const through = look.lens && !moving && this.frames > 0;
    const isQuick = quick && moving;
    this.writeFrame(this.scene, view, look, targets, ratio, through, isQuick);
    this.sortClear(view);

    const solid = encoder.beginRenderPass({
      colorAttachments: [
        { view: targets.color.createView(), loadOp: 'clear', storeOp: 'store' },
        { view: targets.normal.createView(), loadOp: 'clear', storeOp: 'store' },
      ],
      depthStencilAttachment: {
        view: targets.depth.createView(),
        depthClearValue: 1,
        depthLoadOp: 'clear',
        depthStoreOp: 'store',
      },
    });
    solid.setBindGroup(0, this.frame);
    this.drawBatch(solid, this.pipelines.solid.balls, this.balls, 4);
    this.drawBatch(solid, this.pipelines.solid.rods, this.rods, 14);
    this.drawBatch(solid, this.pipelines.solid.mesh, this.mesh, 0);
    solid.end();

    const compose = encoder.beginRenderPass({
      colorAttachments: [{ view: targets.light.createView(), loadOp: 'clear', storeOp: 'store' }],
    });
    compose.setPipeline(this.pipelines.compose);
    compose.setBindGroup(0, this.frame);
    compose.setBindGroup(1, targets.pictures);
    compose.draw(3);
    compose.end();

    if (this.clearBalls || this.clearRods || this.clearMesh) {
      const clear = encoder.beginRenderPass({
        colorAttachments: [{ view: targets.light.createView(), loadOp: 'load', storeOp: 'store' }],
        depthStencilAttachment: { view: targets.depth.createView(), depthReadOnly: true },
      });
      clear.setBindGroup(0, this.frame);
      const batch = (sorted: Sorted | null): Batch =>
        sorted ? { buffer: sorted.buffer, count: sorted.places.length } : NOTHING;
      this.drawBatch(clear, this.pipelines.clear.balls, batch(this.clearBalls), 4);
      this.drawBatch(clear, this.pipelines.clear.rods, batch(this.clearRods), 14);
      const mesh = batch(this.clearMesh);
      this.drawBatch(clear, this.pipelines.clear.mesh, { ...mesh, count: 3 * mesh.count }, 0);
      clear.end();
    }

    if (look.lens) {
      const blur = encoder.beginRenderPass({
        colorAttachments: [
          { view: targets.blurred.createView(), loadOp: 'clear', storeOp: 'store' },
        ],
      });
      blur.setPipeline(this.pipelines.blur);
      blur.setBindGroup(0, this.frame);
      blur.setBindGroup(1, targets.toBlur);
      blur.draw(3);
      blur.end();
    }

    if (this.frames === 0) this.weight = 0;
    const weight = look.lens && !through ? BLURRED : 1;
    this.weight += weight;
    const add = encoder.beginRenderPass({
      colorAttachments: [
        {
          view: targets.sum.createView(),
          loadOp: this.frames === 0 ? 'clear' : 'load',
          storeOp: 'store',
        },
      ],
    });
    add.setPipeline(this.pipelines.add);
    add.setBlendConstant([weight, weight, weight, weight]);
    add.setBindGroup(0, look.lens ? targets.blurredToAdd : targets.toAdd);
    add.draw(3);
    add.end();
    this.frames++;
  }

  /** The sum of the frames, to be shown. */
  get picture(): GPUTexture | null {
    return this.targets?.sum ?? null;
  }

  dispose(): void {
    this.release();
    this.releaseTargets();
    this.uniforms.destroy();
  }

  private drawBatch(
    pass: GPURenderPassEncoder,
    pipeline: GPURenderPipeline,
    { buffer, count }: Batch,
    /** Of each instance, or 0 if the count is of corners. */
    corners: number,
  ): void {
    if (!buffer || count === 0) return;
    pass.setPipeline(pipeline);
    pass.setVertexBuffer(0, buffer);
    if (corners) pass.draw(corners, count);
    else pass.draw(count);
  }

  private turnFocus(scene: Scene, view: View, look: Look, aspect: number, pull: number): void {
    // Measured from the middle of the picture, so that coming closer doesn't count as a change.
    const middle = DISTANCE * view.height;
    const wanted = focusOf(scene, view, look.perspective, aspect) - middle;
    const left = wanted - this.focus;
    this.focusing = pull < 1 && Math.abs(left) > 0.01 * view.height;
    this.focus = this.focusing ? this.focus + pull * left : wanted;
  }

  private writeFrame(
    scene: Scene,
    view: View,
    look: Look,
    targets: Targets,
    ratio: number,
    through: boolean,
    isQuick: boolean,
  ): void {
    const { width, height } = targets;
    const { centre, radius } = scene;
    const { offset, rotation } = view;
    const away = DISTANCE * view.height;
    const middle: Vec3 = [centre[0] + offset[0], centre[1] + offset[1], centre[2] + offset[2]];
    // How far the middle of the scene is behind the middle of the picture.
    const behind = rotate(rotation, offset)[2];
    // Atoms at the rim stick out of the sphere, and tips of arrows more so.
    const reach = radius * 1.15 + 4;
    let near = away + behind - reach;
    if (look.perspective) near = Math.max(0.02 * away, near);
    const far = Math.max(near + 1, away + behind + reach);
    // The first frame isn't moved, so that what moves is sharp. The others go round in the pixel.
    const [jx, jy] =
      this.frames === 0 ? [0, 0] : [halton(this.frames, 2) - 0.5, halton(this.frames, 3) - 0.5];
    const data = new Float32Array(FRAME_SIZE / 4);
    data.set(rotate(rotation, [1, 0, 0]), 0);
    data.set(rotate(rotation, [0, 1, 0]), 4);
    data.set(rotate(rotation, [0, 0, 1]), 8);
    data.set([...middle, away], 12);
    data.set([(view.height / 2) * (width / height), view.height / 2], 16);
    data.set([(2 * jx) / width, (2 * jy) / height, width, height, near, far], 18);
    data.set([away + behind - 0.35 * radius, away + behind + radius * 1.05 + 0.5, look.fade], 24);
    data[27] = look.perspective ? 1 : 0;
    data.set(rgb(look.background), 28);
    data[31] = look.outlines ? 1 : 0;
    data[32] = look.shadows ? 1 : 0;
    data[33] = (performance.now() - this.changedAt) / 1000;
    data[34] = ratio;
    data[35] = this.frames % 64;
    scene.box?.forEach(({ normal, low, high }, i) => {
      const turned = rotate(rotation, normal);
      // Seen from the viewer instead of from the origin of the scene.
      const moved = normal[0] * middle[0] + normal[1] * middle[1] + normal[2] * middle[2];
      data.set([...turned, low - moved - turned[2] * away], 36 + 4 * i);
      data[48 + i] = high - low;
    });
    data[51] = scene.box ? 1 : 0;
    // Over the viewer's left shoulder, and near enough that one sees which side it is on.
    const lamp = [-0.95, 1.25, 1.3].map((x) => x * radius) as [number, number, number];
    data.set([lamp[0], lamp[1], lamp[2] - away - behind, look.lamp ? 1 : 0], 52);
    data.set([...lampColor(look.daylight), Math.hypot(...lamp)], 56);
    // Evenly over the opening, in an order that has some of every part from the start.
    const out = OPENING * Math.sqrt((this.frames * 0.7549) % 1);
    const turned = this.frames * 0.5698 * 2 * Math.PI;
    const [sx, sy] = through ? [out * Math.cos(turned), out * Math.sin(turned)] : [0, 0];
    data.set([sx, sy, away + this.focus, through ? GAPS * OPENING : OPENING], 60);
    // The gaps between frames are small, and few looks are enough for them.
    data.set([through || isQuick ? 6 : 16, isQuick ? 5 : 10], 64);
    this.device.queue.writeBuffer(this.uniforms, 0, data);
  }

  private sortClear(view: View): void {
    // The order stays while the frames of one view are put together.
    if (this.frames > 0) return;
    for (const sorted of [this.clearBalls, this.clearRods, this.clearMesh]) {
      if (!sorted) continue;
      const { data, size, places, buffer } = sorted;
      const [x, y, z] = [0, 1, 2].map(
        (i) => rotate(view.rotation, [i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0])[2],
      ) as [number, number, number];
      const depth = places.map((p) => x * p[0] + y * p[1] + z * p[2]);
      const order = depth.map((_, i) => i).sort((p, q) => depth[p]! - depth[q]!);
      const out = new Float32Array(data.length);
      order.forEach((from, to) =>
        out.set(data.subarray(size * from, size * (from + 1)), size * to),
      );
      this.device.queue.writeBuffer(buffer, 0, out);
    }
  }

  private upload(data: Float32Array<ArrayBuffer>, count: number): Batch {
    if (count === 0) return NOTHING;
    const buffer = this.device.createBuffer({
      size: data.byteLength,
      usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
    });
    this.device.queue.writeBuffer(buffer, 0, data);
    return { buffer, count };
  }

  private uploadSorted(
    data: Float32Array<ArrayBuffer>,
    size: number,
    places: readonly Vec3[],
  ): Sorted | null {
    const { buffer } = this.upload(data, places.length);
    return buffer && { data, size, places, buffer };
  }

  private release(): void {
    for (const one of [
      this.balls,
      this.rods,
      this.mesh,
      this.clearBalls,
      this.clearRods,
      this.clearMesh,
    ]) {
      one?.buffer?.destroy();
    }
    this.balls = this.rods = this.mesh = NOTHING;
    this.clearBalls = this.clearRods = this.clearMesh = null;
  }

  private releaseTargets(): void {
    const { targets } = this;
    if (!targets) return;
    for (const one of [
      targets.color,
      targets.normal,
      targets.depth,
      targets.light,
      targets.blurred,
      targets.sum,
    ]) {
      one.destroy();
    }
    this.targets = null;
  }

  private sized(width: number, height: number): Targets {
    if (this.targets?.width === width && this.targets.height === height) return this.targets;
    this.releaseTargets();
    this.frames = 0;
    const texture = (format: GPUTextureFormat) =>
      this.device.createTexture({
        size: [width, height],
        format,
        usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
      });
    const [color, normal, depth] = [texture(COLOR), texture(COLOR), texture(DEPTH)];
    const [light, blurred, sum] = [texture(LIGHT), texture(LIGHT), texture(LIGHT)];
    const pictures = (first: GPUTexture) =>
      this.device.createBindGroup({
        layout: this.pipelines.compose.getBindGroupLayout(1),
        entries: [first, normal, depth].map((one, binding) => ({
          binding,
          resource: one.createView(),
        })),
      });
    const toAdd = (one: GPUTexture) =>
      this.device.createBindGroup({
        layout: this.pipelines.add.getBindGroupLayout(0),
        entries: [{ binding: 0, resource: one.createView() }],
      });
    this.targets = {
      width,
      height,
      color,
      normal,
      depth,
      light,
      blurred,
      sum,
      pictures: pictures(color),
      toBlur: pictures(light),
      toAdd: toAdd(light),
      blurredToAdd: toAdd(blurred),
    };
    return this.targets;
  }
}

/** Evenly spread numbers from 0 to 1. */
function halton(i: number, base: number): number {
  let [f, r] = [1, 0];
  for (let n = i; n > 0; n = Math.floor(n / base)) {
    f /= base;
    r += f * (n % base);
  }
  return r;
}

export const rgb = (color: number): [number, number, number] => [
  ((color >> 16) & 255) / 255,
  ((color >> 8) & 255) / 255,
  (color & 255) / 255,
];

const minus = (p: Vec3, q: Vec3): Vec3 => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
const crossed = (p: Vec3, q: Vec3): Vec3 => [
  p[1] * q[2] - p[2] * q[1],
  p[2] * q[0] - p[0] * q[2],
  p[0] * q[1] - p[1] * q[0],
];
const unit = (p: Vec3): Vec3 => {
  const n = Math.hypot(...p) || 1;
  return [p[0] / n, p[1] / n, p[2] / n];
};

class MeshWriter {
  /** The middle of each triangle's polygon. */
  readonly places: Vec3[] = [];
  private readonly numbers: number[] = [];
  private readonly colors: number[] = [];

  get corners(): number {
    return this.colors.length;
  }

  data(): Float32Array<ArrayBuffer> {
    const data = new Float32Array(this.numbers);
    const words = new Uint32Array(data.buffer);
    this.colors.forEach((color, i) => (words[CORNER_SIZE * i + 6] = color));
    return data;
  }

  patch({ corners, color, alpha }: Scene['patches'][number]): void {
    if (corners.length < 3) return;
    const middle = corners
      .reduce((sum, p): Vec3 => [sum[0] + p[0], sum[1] + p[1], sum[2] + p[2]], [0, 0, 0] as Vec3)
      .map((x) => x / corners.length) as unknown as Vec3;
    const normal = unit(crossed(minus(corners[1]!, corners[0]!), minus(corners[2]!, corners[0]!)));
    for (let i = 1; i + 1 < corners.length; i++) {
      this.triangle(
        [corners[0]!, corners[i]!, corners[i + 1]!],
        [normal, normal, normal],
        color,
        alpha,
        middle,
      );
    }
  }

  tip({ from, to, radius, color }: Scene['tips'][number]): void {
    const axis = unit(minus(to, from));
    const side = unit(crossed(axis, Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
    const other = crossed(axis, side);
    const n = 28;
    const around = (i: number): Vec3 => {
      const [c, s] = [Math.cos((2 * Math.PI * i) / n), Math.sin((2 * Math.PI * i) / n)];
      return [side[0] * c + other[0] * s, side[1] * c + other[1] * s, side[2] * c + other[2] * s];
    };
    const at = (d: Vec3): Vec3 => [
      from[0] + d[0] * radius,
      from[1] + d[1] * radius,
      from[2] + d[2] * radius,
    ];
    for (let i = 0; i < n; i++) {
      const [p, q] = [around(i), around(i + 1)];
      this.triangle(
        [at(p), at(q), to],
        [p, q, unit([p[0] + q[0], p[1] + q[1], p[2] + q[2]])],
        color,
        1,
        from,
      );
      const back = axis.map((x) => -x) as unknown as Vec3;
      this.triangle([at(q), at(p), from], [back, back, back], color, 1, from);
    }
  }

  private triangle(
    corners: readonly Vec3[],
    normals: readonly Vec3[],
    color: number,
    alpha: number,
    place: Vec3,
  ) {
    corners.forEach((corner, i) => {
      this.numbers.push(...corner, ...normals[i]!, 0, alpha);
      this.colors.push(color);
    });
    this.places.push(place);
  }
}
