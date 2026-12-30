import { clearAt, cutAt, DISTANCE, halfDepth, rotate } from '../camera';
import type { Look, Style, View } from '../types';
import { COLOR, DEPTH, IDS, LIGHT, type Pipelines, SHADES, SPREAD } from './pipelines';
import type { Store } from './store';

/** Frames that are put together when nothing moves. Each is moved by part of a pixel. */
export const FRAMES = 32;

const FRAME_SIZE = 160;
const STYLES: Readonly<Record<Style, number>> = {
  dark: 0,
  painting: 1,
  grey: 2,
  neon: 3,
  microscope: 4,
  depth: 5,
};

/** For the shaders: 0 without a lamp, and from 1 (a candle) to 2 (the day) with one. */
export const lampOf = ({ lamp, daylight }: Look): number => (lamp ? 1 + daylight : 0);

export interface Moment {
  readonly view: View;
  readonly look: Look;
  /** The copy with a rim, counted over all groups, or -1. */
  readonly marked: number;
  /** For trembling, in seconds. */
  readonly time: number;
  /** Pixels for each pixel of the page. */
  readonly ratio: number;
  /** How far behind the middle of the picture things are sharp, if there is a lens. */
  readonly focus: number;
  /** Whether things move, so that the lens may take a shorter way. */
  readonly quick: boolean;
}

interface Targets {
  readonly width: number;
  readonly height: number;
  readonly all: readonly GPUTexture[];
  readonly color: GPUTextureView;
  readonly normal: GPUTextureView;
  readonly id: GPUTextureView;
  readonly depth: GPUTextureView;
  readonly shade: GPUTextureView;
  readonly light: GPUTextureView;
  readonly soft: GPUTextureView;
  readonly small: GPUTextureView;
  readonly spread: GPUTextureView;
  readonly focused: GPUBindGroup;
  readonly sum: GPUTextureView;
  readonly depths: GPUBindGroup;
  readonly pictures: GPUBindGroup;
  readonly toBlur: GPUBindGroup;
  readonly toAdd: GPUBindGroup;
  readonly softToAdd: GPUBindGroup;
}

/** Draws what is in the store, and puts frames of the same view together. */
export class Pane {
  /** Frames that have been put together so far. */
  frames = 0;
  private targets: Targets | null = null;
  private readonly uniforms: GPUBuffer;
  private readonly sampler: GPUSampler;
  private bound: { version: number; frame: GPUBindGroup; own: GPUBindGroup } | null = null;

  constructor(
    private readonly device: GPUDevice,
    private readonly pipelines: Pipelines,
    private readonly store: Store,
  ) {
    this.sampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
    this.uniforms = device.createBuffer({
      size: FRAME_SIZE,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
  }

  /** Draw one more frame and add it to the others. */
  draw(encoder: GPUCommandEncoder, moment: Moment, width: number, height: number): void {
    const groups = this.bind();
    if (!groups || width < 1 || height < 1) return;
    const targets = this.sized(width, height);
    this.writeFrame(moment, targets);

    const bodies = encoder.beginRenderPass({
      colorAttachments: [targets.color, targets.normal, targets.id].map((view) => ({
        view,
        loadOp: 'clear' as const,
        storeOp: 'store' as const,
      })),
      depthStencilAttachment: {
        view: targets.depth,
        depthClearValue: 1,
        depthLoadOp: 'clear',
        depthStoreOp: 'store',
      },
    });
    bodies.setPipeline(this.pipelines.bodies);
    bodies.setBindGroup(0, groups.frame);
    this.store.draw(bodies, groups.own);
    bodies.end();

    const screen = (
      pipeline: GPURenderPipeline,
      views: readonly GPUTextureView[],
      bound: readonly GPUBindGroup[],
      loadOp: GPULoadOp = 'clear',
    ) => {
      const pass = encoder.beginRenderPass({
        colorAttachments: views.map((view) => ({ view, loadOp, storeOp: 'store' as const })),
      });
      pass.setPipeline(pipeline);
      bound.forEach((one, i) => pass.setBindGroup(i, one));
      pass.draw(3);
      pass.end();
    };
    screen(this.pipelines.shade, [targets.shade], [groups.frame, targets.depths]);
    screen(this.pipelines.compose, [targets.light], [groups.frame, targets.pictures]);
    const { lens } = moment.look;
    const loadOp = this.frames === 0 ? 'clear' : 'load';
    if (lens && moment.quick) {
      const { small, spread, sum } = targets;
      screen(this.pipelines.lensFast, [small, spread], [groups.frame, targets.toBlur]);
      screen(this.pipelines.focus, [sum], [groups.frame, targets.focused], loadOp);
    } else {
      if (lens) screen(this.pipelines.lens, [targets.soft], [groups.frame, targets.toBlur]);
      const from = lens ? targets.softToAdd : targets.toAdd;
      screen(this.pipelines.add, [targets.sum], [from], loadOp);
    }
    this.frames++;
  }

  /** The sum of the frames, to be shown. */
  get picture(): GPUTextureView | null {
    return this.targets?.sum ?? null;
  }

  dispose(): void {
    this.releaseTargets();
    this.uniforms.destroy();
  }

  private bind() {
    const { beads, places, groups, version, uniformSize } = this.store;
    if (!beads || !places || !groups) return null;
    if (this.bound?.version !== version) {
      const { device, pipelines } = this;
      this.bound = {
        version,
        frame: device.createBindGroup({
          layout: pipelines.frame,
          entries: [this.uniforms, beads, places].map((buffer, binding) => ({
            binding,
            resource: { buffer },
          })),
        }),
        own: device.createBindGroup({
          layout: pipelines.group,
          entries: [{ binding: 0, resource: { buffer: groups, size: uniformSize } }],
        }),
      };
    }
    return this.bound;
  }

  private writeFrame({ view, look, marked, time, ratio, focus }: Moment, targets: Targets): void {
    const { width, height } = targets;
    const size = this.store.scene!.size;
    const { offset, rotation } = view;
    const away = DISTANCE * view.height;
    // How far the middle of the scene is behind the middle of the picture, and how deep it is.
    const behind = rotate(rotation, offset)[2];
    const deep = halfDepth(view, size);
    const near = Math.max(0.02 * away, away + behind - deep - 15);
    const far = Math.max(near + 1, away + behind + deep + 15);
    // The first frame isn't moved, so that what moves is sharp. The others go round in the pixel.
    const [jx, jy] =
      this.frames === 0 ? [0, 0] : [halton(this.frames, 2) - 0.5, halton(this.frames, 3) - 0.5];
    const data = new Float32Array(FRAME_SIZE / 4);
    data.set(rotate(rotation, [1, 0, 0]), 0);
    data.set(rotate(rotation, [0, 1, 0]), 4);
    data.set(rotate(rotation, [0, 0, 1]), 8);
    data.set([...offset, away], 12);
    data.set([(view.height / 2) * (width / height), view.height / 2], 16);
    data.set([(2 * jx) / width, (2 * jy) / height, width, height, near, far], 18);
    data.set([away + behind - 0.3 * deep, away + behind + 1.15 * deep], 24);
    data[26] = look.outlines ? 1 : 0;
    data[27] = look.shadows ? 1 : 0;
    data.set(look.background, 28);
    data[31] = STYLES[look.style];
    data[32] = time;
    data[33] = ratio;
    data[34] = cutAt(look.cut, size[2]);
    data[35] = marked;
    data[36] = clearAt(look.clear, view, size);
    data[37] = lampOf(look);
    data[38] = away + focus;
    // Another turn of the blur for each frame, so that a still picture gets smooth.
    data[39] = this.frames;
    this.device.queue.writeBuffer(this.uniforms, 0, data);
  }

  private releaseTargets(): void {
    this.targets?.all.forEach((one) => one.destroy());
    this.targets = null;
  }

  private sized(width: number, height: number): Targets {
    if (this.targets?.width === width && this.targets.height === height) return this.targets;
    this.releaseTargets();
    this.frames = 0;
    const half = [Math.ceil(width / 2), Math.ceil(height / 2)];
    const all = (
      [COLOR, COLOR, IDS, DEPTH, SHADES, LIGHT, LIGHT, LIGHT, LIGHT, SPREAD] as const
    ).map((format, i) =>
      this.device.createTexture({
        size: i < 8 ? [width, height] : half,
        format,
        usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
      }),
    );
    const [color, normal, id, depth, shade, light, soft, sum, small, spread] = all.map((one) =>
      one.createView(),
    ) as [
      GPUTextureView,
      GPUTextureView,
      GPUTextureView,
      GPUTextureView,
      GPUTextureView,
      GPUTextureView,
      GPUTextureView,
      GPUTextureView,
      GPUTextureView,
      GPUTextureView,
    ];
    const group = (layout: GPUBindGroupLayout, views: readonly GPUTextureView[]) =>
      this.device.createBindGroup({
        layout,
        entries: views.map((resource, binding) => ({ binding, resource })),
      });
    this.targets = {
      width,
      height,
      all,
      color,
      normal,
      id,
      depth,
      shade,
      light,
      soft,
      sum,
      small,
      spread,
      depths: group(this.pipelines.depths, [normal, depth]),
      pictures: group(this.pipelines.pictures, [normal, depth, color, id, shade]),
      toBlur: group(this.pipelines.depths, [light, depth]),
      focused: this.device.createBindGroup({
        layout: this.pipelines.focused,
        entries: [
          ...[light, depth, small, spread].map((resource, binding) => ({ binding, resource })),
          { binding: 4, resource: this.sampler },
        ],
      }),
      toAdd: group(this.pipelines.add.getBindGroupLayout(0), [light]),
      softToAdd: group(this.pipelines.add.getBindGroupLayout(0), [soft]),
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
