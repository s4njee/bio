import { EngineError } from '../types';

/** The graphics card, or an explanation of why there is none. */
export async function openDevice(): Promise<GPUDevice> {
  if (!('gpu' in navigator) || !navigator.gpu) {
    throw new EngineError(
      window.isSecureContext
        ? 'This browser can’t draw with WebGPU, which Mesoscale needs.'
        : 'Browsers only allow WebGPU on secure pages. Open Mesoscale through https.',
    );
  }
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) throw new EngineError('The browser found no graphics card that it can use.');
  try {
    return await adapter.requestDevice();
  } catch {
    throw new EngineError('The graphics card is busy or was turned off for this page.');
  }
}
