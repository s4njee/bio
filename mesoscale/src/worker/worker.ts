import { readShapes, type Structures } from '../molecules/shapes';
import { sceneOf } from '../scenes';
import type { FromWorker, ToWorker } from './messages';
import { Player } from './player';

let player: { readonly id: number; readonly player: Player } | null = null;
let structures: Promise<Structures> | null = null;

const say = (message: FromWorker, transfer: Transferable[] = []) =>
  self.postMessage(message, { transfer });

function load(url: string): Promise<Structures> {
  structures ??= fetch(url)
    .then((answer) => {
      if (!answer.ok) throw new Error('The shapes of the molecules could not be loaded.');
      return answer.text();
    })
    .then(readShapes)
    .catch((error: unknown) => {
      // The next try may go better.
      structures = null;
      throw error;
    });
  return structures;
}

let latest = 0;

self.onmessage = async ({ data }: MessageEvent<ToWorker>) => {
  if (data.type === 'open') {
    latest = data.id;
    try {
      const shapes = await load(data.shapes);
      // Someone may have gone on to another scene in the meantime.
      if (latest !== data.id) return;
      const spec = sceneOf(data.scene);
      if (!spec) throw new Error(`There is no scene called “${data.scene}”.`);
      player = { id: data.id, player: new Player(spec, shapes, data.crowding) };
      player.player.watch(data.watch);
      say({ type: 'opened', id: data.id, stage: player.player.stage });
    } catch (error) {
      say({
        type: 'failed',
        id: data.id,
        message: error instanceof Error ? error.message : String(error),
      });
    }
    return;
  }
  if (player?.id !== data.id) return;
  const { player: one } = player;
  if (data.type === 'card') {
    const card = one.card();
    say({ type: 'card', id: data.id, card }, [
      card.solids.buffer as ArrayBuffer,
      ...card.fields.map(({ data: numbers }) => numbers.buffer as ArrayBuffer),
    ]);
  } else if (data.type === 'crowd') one.crowd(data.crowding);
  else if (data.type === 'watch') one.watch(data.molecule);
  else {
    const reading = one.step(data.steps);
    const places = one.places();
    say({ type: 'places', id: data.id, places, time: one.time, watched: one.watched, reading }, [
      places.buffer as ArrayBuffer,
    ]);
  }
};
