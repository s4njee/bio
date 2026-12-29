import { ADD, BODIES, COMPOSE, SHADE, SHOW } from './shaders';

export const COLOR: GPUTextureFormat = 'rgba8unorm';
export const IDS: GPUTextureFormat = 'r32uint';
export const LIGHT: GPUTextureFormat = 'rgba16float';
export const DEPTH: GPUTextureFormat = 'depth32float';

export interface Pipelines {
  readonly frame: GPUBindGroupLayout;
  readonly group: GPUBindGroupLayout;
  readonly depths: GPUBindGroupLayout;
  readonly pictures: GPUBindGroupLayout;
  readonly bodies: GPURenderPipeline;
  readonly shade: GPURenderPipeline;
  readonly compose: GPURenderPipeline;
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
  const module = (code: string) => device.createShaderModule({ code });
  const layout = (...bindGroupLayouts: GPUBindGroupLayout[]) =>
    device.createPipelineLayout({ bindGroupLayouts });
  const screen = (
    code: GPUShaderModule,
    where: GPUPipelineLayout | 'auto',
    target: GPUColorTargetState,
  ) => ({
    layout: where,
    vertex: { module: code, entryPoint: 'vertex' },
    fragment: { module: code, entryPoint: 'fragment', targets: [target] },
    primitive: { topology: 'triangle-list' as const },
  });
  const plus: GPUBlendComponent = { srcFactor: 'one', dstFactor: 'one' };

  const bodyShader = module(BODIES);
  const [bodies, shade, compose, add] = await Promise.all([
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
      screen(module(SHADE), layout(frame, depths), { format: 'r8unorm' }),
    ),
    device.createRenderPipelineAsync(
      screen(module(COMPOSE), layout(frame, pictures), { format: LIGHT }),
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
    bodies,
    shade,
    compose,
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
