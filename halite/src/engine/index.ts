import type { Engine, EngineEvents } from './types';

export * from './camera';
export * from './types';

/** Starts the engine inside `host`. Loaded on demand, so that the page itself shows first. */
export async function createEngine(host: HTMLElement, events?: EngineEvents): Promise<Engine> {
  const { createRenderer } = await import('./gpu/renderer');
  return createRenderer(host, events);
}
