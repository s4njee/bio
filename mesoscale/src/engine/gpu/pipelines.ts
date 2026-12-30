import { ADD, bodies as bodiesCode, COMPOSE, FOCUS, LENS, LENS_FAST, SHADE, SHOW } from './shaders';

export const COLOR: GPUTextureFormat = 'rgba8unorm';
export const IDS: GPUTextureFormat = 'r32uint';
export const LIGHT: GPUTextureFormat = 'rgba16float';
/** What is dark in corners, and where the lamp doesn't reach. */
export const SHADES: GPUTextureFormat = 'rg8unorm';
/** How much of the blur in a pixel comes from what is nearer. */
export const SPREAD: GPUTextureFormat = 'r8unorm';
export const DEPTH: GPUTextureFormat = 'depth32float';

export interface Pipelines {
  readonly frame: GPUBindGroupLayout;
  readonly group: GPUBindGroupLayout;
  readonly depths: GPUBindGroupLayout;
  readonly pictures: GPUBindGroupLayout;
  readonly focused: GPUBindGroupLayout;
  readonly bodies: GPURenderPipeline;
  readonly shade: GPURenderPipeline;
  readonly compose: GPURenderPipeline;
  readonly lens: GPURenderPipeline;
  readonly lensFast: GPURenderPipeline;
  readonly focus: GPURenderPipeline;
  readonly add: GPURenderPipeline;
  show(format: GPUTextureFormat): GPURenderPipeline;
}

export async function createPipelines(device: GPUDevice): Promise<Pipelines> {
  const { VERTEX, FRAGMENT } = GPUShaderStage;
  const frame = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: VERTEX | FRAGMENT, buffer: {} },
      { binding: 1, visibility: VERTEX, buffer: { type: 'read-only-storage' } },
      { binding: 2, visibility: VERTEX, buffer: { type: 'read-only-storage' } },
    ],
  });
  const group = device.createBindGroupLayout({
    entries: [{ binding: 0, visibility: VERTEX | FRAGMENT, buffer: { hasDynamicOffset: true } }],
  });
  const picture = (binding: number, sampleType: GPUTextureSampleType) => ({
    binding,
    visibility: FRAGMENT,
    texture: { sampleType },
  });
  const first = [picture(0, 'unfilterable-float'), picture(1, 'depth')];
  const depths = device.createBindGroupLayout({ entries: first });
  const pictures = device.createBindGroupLayout({
    entries: [
      ...first,
      picture(2, 'unfilterable-float'),
      picture(3, 'uint'),
      picture(4, 'unfilterable-float'),
    ],
  });
  const focused = device.createBindGroupLayout({
    entries: [
      ...first,
      picture(2, 'float'),
      picture(3, 'float'),
      { binding: 4, visibility: FRAGMENT, sampler: {} },
    ],
  });
  const module = (code: string) => device.createShaderModule({ code });
  const layout = (...bindGroupLayouts: GPUBindGroupLayout[]) =>
    device.createPipelineLayout({ bindGroupLayouts });
  const screen = (
    code: GPUShaderModule,
    where: GPUPipelineLayout | 'auto',
    ...targets: GPUColorTargetState[]
  ) => ({
    layout: where,
    vertex: { module: code, entryPoint: 'vertex' },
    fragment: { module: code, entryPoint: 'fragment', targets },
    primitive: { topology: 'triangle-list' as const },
  });
  const plus: GPUBlendComponent = { srcFactor: 'one', dstFactor: 'one' };

  const bodyShader = module(
    bodiesCode(navigator.gpu.wgslLanguageFeatures?.has('fragment_depth') ?? false),
  );
  const [bodies, shade, compose, lens, lensFast, focus, add] = await Promise.all([
    device.createRenderPipelineAsync({
      layout: layout(frame, group),
      vertex: { module: bodyShader, entryPoint: 'vertex' },
      fragment: {
        module: bodyShader,
        entryPoint: 'fragment',
        targets: [{ format: COLOR }, { format: COLOR }, { format: IDS }],
      },
      primitive: { topology: 'triangle-strip' },
      depthStencil: { format: DEPTH, depthWriteEnabled: true, depthCompare: 'less' },
    }),
    device.createRenderPipelineAsync(
      screen(module(SHADE), layout(frame, depths), { format: SHADES }),
    ),
    device.createRenderPipelineAsync(
      screen(module(COMPOSE), layout(frame, pictures), { format: LIGHT }),
    ),
    device.createRenderPipelineAsync(
      screen(module(LENS), layout(frame, depths), { format: LIGHT }),
    ),
    device.createRenderPipelineAsync(
      screen(module(LENS_FAST), layout(frame, depths), { format: LIGHT }, { format: SPREAD }),
    ),
    device.createRenderPipelineAsync(
      screen(module(FOCUS), layout(frame, focused), {
        format: LIGHT,
        blend: { color: plus, alpha: plus },
      }),
    ),
    device.createRenderPipelineAsync(
      screen(module(ADD), 'auto', { format: LIGHT, blend: { color: plus, alpha: plus } }),
    ),
  ]);
  const showShader = module(SHOW);
  const shown = new Map<GPUTextureFormat, GPURenderPipeline>();
  return {
    frame,
    group,
    depths,
    pictures,
    focused,
    bodies,
    shade,
    compose,
    lens,
    lensFast,
    focus,
    add,
    show: (format) => {
      let one = shown.get(format);
      if (!one) {
        one = device.createRenderPipeline(screen(showShader, 'auto', { format }));
        shown.set(format, one);
      }
      return one;
    },
  };
}
