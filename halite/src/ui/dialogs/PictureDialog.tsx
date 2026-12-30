import { createMemo, createSignal, Show } from 'solid-js';
import { cross, length, scale } from '../../crystal';
import { findTour } from '../../learn/tours';
import { buildScene } from '../../model/scene';
import { useApp } from '../../state/app';
import { layersMovie, type MovieOptions, movieType, tourMovie, turnMovie } from '../../state/movie';
import { captionFor, savePicture } from '../../state/pictures';
import { downloadFile } from '../download';
import { Choice } from '../DrawingOptions';
import { Button } from '../primitives/Button';
import { Dialog } from '../primitives/Dialog';
import { Toggle } from '../primitives/Toggle';

const SIZES = {
  report: { name: 'Report, 1600 × 1200', width: 1600, height: 1200 },
  slide: { name: 'Slide, 1920 × 1080', width: 1920, height: 1080 },
  square: { name: 'Square, 1200 × 1200', width: 1200, height: 1200 },
  poster: { name: 'Poster, 4000 × 3000', width: 4000, height: 3000 },
} as const;
const BACKGROUNDS = { white: 0xffffff, black: 0x000000, clear: null } as const;
const KINDS = { turn: 'One turn', layers: 'Layer by layer', tour: 'The tour' } as const;

export function PictureDialog(props: { onClose: () => void }) {
  const app = useApp();
  const [size, setSize] = createSignal<keyof typeof SIZES>('report');
  const [ground, setGround] = createSignal<keyof typeof BACKGROUNDS>('white');
  const [legend, setLegend] = createSignal(true);
  const [bar, setBar] = createSignal(true);
  const [kind, setKind] = createSignal<keyof typeof KINDS>('turn');
  const [said, setSaid] = createSignal('');
  const [progress, setProgress] = createSignal<number | null>(null);
  const [copied, setCopied] = createSignal(false);
  const caption = createMemo(() => captionFor(app.model()));
  let stop: AbortController | null = null;

  const picture = async () => {
    const engine = app.engine();
    if (!engine) return;
    const { width, height } = SIZES[size()];
    try {
      setSaid(
        await savePicture(engine, app.model(), {
          width,
          height,
          background: BACKGROUNDS[ground()],
          legend: legend(),
          scale: bar(),
        }),
      );
    } catch (error) {
      setSaid(error instanceof Error ? error.message : String(error));
    }
  };

  const movie = async () => {
    const engine = app.engine();
    const object = app.active();
    if (!engine || !object) return;
    stop = new AbortController();
    setSaid('');
    setProgress(0);
    const options: MovieOptions = {
      width: 1280,
      height: 720,
      background: BACKGROUNDS[ground()] ?? 0xffffff,
      legend: legend(),
      scale: bar(),
      seconds: kind() === 'tour' ? 40 : 8,
      onProgress: setProgress,
      signal: stop.signal,
    };
    try {
      let blob: Blob;
      const tour = findTour(app.tour()?.id ?? '');
      if (kind() === 'tour' && tour) {
        blob = await tourMovie(
          engine,
          tour,
          async (commands) => {
            await app.present(tour.title, commands, `tour ${tour.id}`);
            return app.model();
          },
          options,
        );
      } else if (kind() === 'layers') {
        const [a, b] = object.crystal.cell.vectors;
        const up = cross(a, b);
        blob = await layersMovie(
          engine,
          app.model(),
          buildScene(object, { names: app.model().names }),
          scale(up, 1 / length(up)),
          options,
        );
      } else {
        blob = await turnMovie(engine, app.model(), options);
      }
      const name = `${kind() === 'tour' && tour ? tour.id : object.name}.${blob.type.endsWith('mp4') ? 'mp4' : 'webm'}`;
      downloadFile(name, blob);
      setSaid(`Saved ${name}`);
    } catch (error) {
      setSaid(
        stop.signal.aborted ? 'Stopped.' : error instanceof Error ? error.message : String(error),
      );
    }
    setProgress(null);
  };

  const close = () => {
    stop?.abort();
    props.onClose();
  };
  return (
    <Dialog title="Picture or movie" open wide onClose={close}>
      <Choice
        label="Size"
        value={size()}
        options={Object.entries(SIZES).map(
          ([id, { name }]) => [id as keyof typeof SIZES, name] as const,
        )}
        onChange={(next) => setSize(() => next)}
      />
      <Choice
        label="Background"
        value={ground()}
        options={[
          ['white', 'White'],
          ['black', 'Black'],
          ['clear', 'Transparent'],
        ]}
        onChange={(next) => setGround(() => next)}
      />
      <Toggle label="Say which colour is which" on={legend()} onChange={setLegend} />
      <Toggle label="Scale bar" on={bar() && !app.model().drawing.perspective} onChange={setBar} />
      <Show when={app.model().drawing.perspective}>
        <p class="faint">
          With perspective, no one scale is true for the whole picture, so there is no bar.
        </p>
      </Show>
      <div class="button-row">
        <Button primary onClick={() => void picture()}>
          Save the picture
        </Button>
      </div>
      <section>
        <h3>Caption</h3>
        <p>{caption()}</p>
        <Button
          onClick={() =>
            void navigator.clipboard.writeText(caption()).then(
              () => setCopied(true),
              () => setSaid('The browser didn’t allow copying. Select the caption instead.'),
            )
          }
        >
          {copied() ? 'Copied' : 'Copy the caption'}
        </Button>
      </section>
      <Show when={movieType()} fallback={<p class="faint">This browser can’t record movies.</p>}>
        <section>
          <h3>Movie</h3>
          <Choice
            label="What it shows"
            value={kind()}
            options={(Object.keys(KINDS) as (keyof typeof KINDS)[])
              .filter((one) => one !== 'tour' || app.tour())
              .map((one) => [one, KINDS[one]] as const)}
            onChange={(next) => setKind(() => next)}
          />
          <div class="button-row">
            <Show
              when={progress() !== null}
              fallback={<Button onClick={() => void movie()}>Record</Button>}
            >
              <progress max={1} value={progress()!} aria-label="Recording" />
              <Button onClick={() => stop?.abort()}>Stop</Button>
            </Show>
          </div>
        </section>
      </Show>
      <p role="status">{said()}</p>
    </Dialog>
  );
}
