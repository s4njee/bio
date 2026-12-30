import type { Engine, Scene, View } from '../engine';
import { about, invert, multiply, rotate } from '../engine/camera';
import { commandsOf, type Tour } from '../learn/tours';
import type { Model } from '../model/types';
import { drawPicture, type PictureOptions } from './pictures';

const FRAMES_PER_SECOND = 30;

/** Of those this browser can write, the one that most programs can play. */
const TYPES = [
  'video/mp4;codecs=avc1.640028',
  'video/mp4',
  'video/webm;codecs=vp9',
  'video/webm',
] as const;

export const movieType = (): string | null =>
  typeof MediaRecorder === 'undefined'
    ? null
    : (TYPES.find((type) => MediaRecorder.isTypeSupported(type)) ?? null);

export class MovieError extends Error {}

export interface Film {
  /** Puts what `draw` leaves on the canvas into the movie, for `frames` frames. */
  add(frames?: number): Promise<void>;
  readonly context: CanvasRenderingContext2D;
}

/** Records frame by frame. The clock of the recording only runs while there is something new to see. */
async function film(
  width: number,
  height: number,
  make: (film: Film) => Promise<void>,
): Promise<Blob> {
  const type = movieType();
  if (!type) throw new MovieError('This browser can’t record movies.');
  const canvas = document.createElement('canvas');
  // Video encoders want even numbers.
  canvas.width = width & ~1;
  canvas.height = height & ~1;
  const context = canvas.getContext('2d')!;
  const stream = canvas.captureStream(0);
  const [track] = stream.getVideoTracks() as [CanvasCaptureMediaStreamTrack];
  const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 12e6 });
  const parts: Blob[] = [];
  recorder.ondataavailable = ({ data }) => parts.push(data);
  const done = new Promise<void>((resolve, reject) => {
    recorder.onstop = () => resolve();
    recorder.onerror = () => reject(new MovieError('The recording stopped with an error.'));
  });
  recorder.start();
  recorder.pause();
  try {
    await make({
      context,
      async add(frames = 1) {
        for (let i = 0; i < frames; i++) {
          recorder.resume();
          track.requestFrame();
          await new Promise((resolve) => setTimeout(resolve, 1000 / FRAMES_PER_SECOND));
          recorder.pause();
        }
      },
    });
  } finally {
    recorder.stop();
  }
  await done;
  return new Blob(parts, { type: type.split(';')[0]! });
}

export interface MovieOptions extends PictureOptions {
  readonly seconds: number;
  /** From 0 to 1. */
  readonly onProgress: (done: number) => void;
  readonly signal: AbortSignal;
}

/** Once around. */
/** The direction of the crystal that is most nearly upright, so that it turns like something on a table. */
function uprightOf(rotation: View['rotation']): readonly [number, number, number] {
  const up = rotate(invert(rotation), [0, 1, 0]);
  const most = up.reduce((best, x, i) => (Math.abs(x) > Math.abs(up[best]!) ? i : best), 0);
  const sign = Math.sign(up[most]!);
  return [0, 1, 2].map((i) => (i === most ? sign : 0)) as unknown as [number, number, number];
}

export function turnMovie(engine: Engine, model: Model, options: MovieOptions): Promise<Blob> {
  return film(options.width, options.height, async ({ context, add }) => {
    const before = engine.getView();
    const frames = Math.round(options.seconds * FRAMES_PER_SECOND);
    const axis = uprightOf(before.rotation);
    try {
      for (let i = 0; i < frames; i++) {
        options.signal.throwIfAborted();
        context.drawImage(await drawPicture(engine, model, options), 0, 0);
        await add();
        engine.setView({
          rotation: multiply(before.rotation, about(axis, ((i + 1) * 2 * Math.PI) / frames)),
        });
        options.onProgress((i + 1) / frames);
      }
    } finally {
      engine.setView(before);
    }
  });
}

/** The part of a scene up to a height, measured along `up`. */
function below(scene: Scene, up: readonly number[], limit: number): Scene {
  const isIn = (p: readonly number[]) => p[0]! * up[0]! + p[1]! * up[1]! + p[2]! * up[2]! <= limit;
  return {
    ...scene,
    balls: scene.balls.filter(({ position }) => isIn(position)),
    rods: scene.rods.filter(({ from, to }) => isIn(from) && isIn(to)),
    patches: scene.patches.filter(({ corners }) => corners.every(isIn)),
    labels: scene.labels.filter(({ position }) => isIn(position)),
  };
}

/** Layer after layer, along `up`. */
export function layersMovie(
  engine: Engine,
  model: Model,
  scene: Scene,
  up: readonly number[],
  options: MovieOptions,
): Promise<Blob> {
  const heights = [
    ...new Set(
      scene.balls.map(
        ({ position }) => Math.round(10 * position.reduce((sum, x, i) => sum + x * up[i]!, 0)) / 10,
      ),
    ),
  ].sort((p, q) => p - q);
  const layers = heights.filter((h, i) => i === 0 || h - heights[i - 1]! > 0.3);
  return film(options.width, options.height, async ({ context, add }) => {
    const hold = Math.max(6, Math.round((options.seconds * FRAMES_PER_SECOND) / layers.length));
    try {
      for (const [i, height] of layers.entries()) {
        options.signal.throwIfAborted();
        engine.setScenes([below(scene, up, height + 0.25)]);
        context.drawImage(await drawPicture(engine, model, options), 0, 0);
        await add(hold);
        options.onProgress((i + 1) / layers.length);
      }
    } finally {
      engine.setScenes([scene]);
    }
  });
}

/** Every step of a tour with its title, turning a little. */
export function tourMovie(
  engine: Engine,
  tour: Tour,
  present: (commands: readonly string[]) => Promise<Model>,
  options: MovieOptions,
): Promise<Blob> {
  const { width, height } = options;
  return film(width, height, async ({ context, add }) => {
    const frames = Math.round((options.seconds * FRAMES_PER_SECOND) / tour.steps.length);
    for (const [i, step] of tour.steps.entries()) {
      const model = await present(commandsOf(step));
      // Turning to where the step looks from takes a moment.
      await new Promise((resolve) => setTimeout(resolve, 900));
      for (let k = 0; k < frames; k++) {
        options.signal.throwIfAborted();
        engine.turn(0.25 / frames, 0);
        context.drawImage(await drawPicture(engine, model, options), 0, 0);
        const size = Math.round(height / 22);
        context.font = `600 ${size}px "Xcalibur Inter", system-ui, sans-serif`;
        context.textAlign = 'center';
        context.fillStyle = (options.background ?? 0) > 0x888888 ? '#111318' : '#fafafa';
        context.fillText(step.title, width / 2, size * 1.6);
        await add();
        options.onProgress((i + (k + 1) / frames) / tour.steps.length);
      }
    }
  });
}
