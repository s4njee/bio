import { ADD, BALLS, BLUR, COMPOSE, MESH, RODS, SHOW } from './shaders';

export const COLOR: GPUTextureFormat = 'rgba8unorm';
export const LIGHT: GPUTextureFormat = 'rgba16float';
export const DEPTH: GPUTextureFormat = 'depth32float';

/** Numbers in each ball, rod and corner of a mesh. */
export const BALL_SIZE = 19;
export const ROD_SIZE = 12;
export const CORNER_SIZE = 8;

const BLEND: GPUBlendState = {
  color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' },
  alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' },
};
/** The constant is how many frames one counts for. */
const SUM: GPUBlendState = {
  color: { srcFactor: 'constant', dstFactor: 'one' },
  alpha: { srcFactor: 'constant', dstFactor: 'one' },
};

type Layout = readonly (readonly [GPUVertexFormat, number])[];

const buffer = (
  size: number,
  stepMode: GPUVertexStepMode,
  layout: Layout,
): GPUVertexBufferLayout => ({
  arrayStride: 4 * size,
  stepMode,
  attributes: layout.map(([format, at], shaderLocation) => ({
    format,
    offset: 4 * at,
    shaderLocation,
  })),
});

const BALL = buffer(BALL_SIZE, 'instance', [
  ['float32x4', 0],
  ['uint32x2', 4],
  ['float32x4', 6],
  ['float32x3', 10],
  ['float32x3', 13],
  ['float32x3', 16],
]);
const ROD = buffer(ROD_SIZE, 'instance', [
  ['float32x4', 0],
  ['float32x4', 4],
  ['uint32x2', 8],
  ['float32x2', 10],
]);
const CORNER = buffer(CORNER_SIZE, 'vertex', [
  ['float32x3', 0],
  ['float32x3', 3],
  ['uint32', 6],
  ['float32', 7],
]);

export interface Pipelines {
  readonly frame: GPUBindGroupLayout;
  readonly solid: Record<'balls' | 'rods' | 'mesh', GPURenderPipeline>;
  readonly clear: Record<'balls' | 'rods' | 'mesh', GPURenderPipeline>;
  readonly compose: GPURenderPipeline;
  readonly blur: GPURenderPipeline;
  readonly add: GPURenderPipeline;
  show(format: GPUTextureFormat): GPURenderPipeline;
}

export async function createPipelines(device: GPUDevice): Promise<Pipelines> {
  const { VERTEX, FRAGMENT } = GPUShaderStage;
  const frame = device.createBindGroupLayout({
    entries: [{ binding: 0, visibility: VERTEX | FRAGMENT, buffer: {} }],
  });
  const pictures = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: FRAGMENT, texture: { sampleType: 'unfilterable-float' } },
      { binding: 1, visibility: FRAGMENT, texture: { sampleType: 'unfilterable-float' } },
      { binding: 2, visibility: FRAGMENT, texture: { sampleType: 'depth' } },
    ],
  });
  const module = (code: string) => device.createShaderModule({ code });
  const things = device.createPipelineLayout({ bindGroupLayouts: [frame] });

  const draw = (
    shader: GPUShaderModule,
    entryPoint: 'solid' | 'clear',
    vertices: GPUVertexBufferLayout,
    topology: GPUPrimitiveTopology,
    cullMode: GPUCullMode,
  ) =>
    device.createRenderPipelineAsync({
      layout: things,
      vertex: { module: shader, entryPoint: 'vertex', buffers: [vertices] },
      fragment: {
        module: shader,
        entryPoint,
        targets:
          entryPoint === 'solid'
            ? [{ format: COLOR }, { format: COLOR }]
            : [{ format: LIGHT, blend: BLEND }],
      },
      primitive: { topology, cullMode },
      depthStencil: {
        format: DEPTH,
        depthWriteEnabled: entryPoint === 'solid',
        depthCompare: 'less',
      },
    });

  const screen = (
    code: GPUShaderModule,
    layout: GPUPipelineLayout | 'auto',
    target: GPUColorTargetState,
  ) => ({
    layout,
    vertex: { module: code, entryPoint: 'vertex' },
    fragment: { module: code, entryPoint: 'fragment', targets: [target] },
    primitive: { topology: 'triangle-list' as const },
  });

  const [ballShader, rodShader, meshShader] = [module(BALLS), module(RODS), module(MESH)];
  const kinds = async (entry: 'solid' | 'clear') => {
    const [balls, rods, mesh] = await Promise.all([
      draw(ballShader, entry, BALL, 'triangle-strip', 'none'),
      draw(rodShader, entry, ROD, 'triangle-strip', entry === 'solid' ? 'none' : 'back'),
      draw(meshShader, entry, CORNER, 'triangle-list', 'none'),
    ]);
    return { balls, rods, mesh };
  };
  const both = device.createPipelineLayout({ bindGroupLayouts: [frame, pictures] });
  const [solid, clear, compose, blur, add] = await Promise.all([
    kinds('solid'),
    kinds('clear'),
    device.createRenderPipelineAsync(screen(module(COMPOSE), both, { format: LIGHT })),
    device.createRenderPipelineAsync(screen(module(BLUR), both, { format: LIGHT })),
    device.createRenderPipelineAsync(screen(module(ADD), 'auto', { format: LIGHT, blend: SUM })),
  ]);
  const showShader = module(SHOW);
  const shown = new Map<GPUTextureFormat, GPURenderPipeline>();
  return {
    frame,
    solid,
    clear,
    compose,
    blur,
    add,
    show: (format) => {
      let one = shown.get(format);
      if (!one) {
        shown.set(
          format,
          (one = device.createRenderPipeline(screen(showShader, 'auto', { format }))),
        );
      }
      return one;
    },
  };
}
