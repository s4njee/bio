import { createSignal } from 'solid-js';
import { sceneOf } from '../../scenes';
import { useApp } from '../../state/app';
import { captionFor, savePicture } from '../../state/pictures';
import { downloadFile } from '../download';
import { Choice } from '../DrawingOptions';
import { Button } from '../primitives/Button';
import { Dialog } from '../primitives/Dialog';
import { Toggle } from '../primitives/Toggle';

const SIZES = {
  slide: { name: 'Slide, 1920 × 1080', width: 1920, height: 1080 },
  report: { name: 'Report, 2000 × 1500', width: 2000, height: 1500 },
  square: { name: 'Square, 1600 × 1600', width: 1600, height: 1600 },
  poster: { name: 'Poster, 4000 × 3000', width: 4000, height: 3000 },
} as const;
type Size = keyof typeof SIZES;

export function PictureDialog(props: { onClose: () => void }) {
  const app = useApp();
  const [size, setSize] = createSignal<Size>('slide');
  const [bar, setBar] = createSignal(true);
  const [busy, setBusy] = createSignal(false);
  const [said, setSaid] = createSignal('');
  const scene = sceneOf(app.now().scene ?? '');
  const caption = scene ? captionFor(scene, app.now(), app.stage()?.usual ?? 0) : '';

  const save = async () => {
    const engine = app.engine();
    if (!engine || !scene) return;
    setBusy(true);
    setSaid('');
    try {
      const { width, height } = SIZES[size()];
      const { name, blob } = await savePicture(engine, scene, app.now(), {
        width,
        height,
        bar: bar(),
      });
      downloadFile(name, blob);
      setSaid(`Saved ${name}`);
    } catch (error) {
      setSaid(error instanceof Error ? error.message : String(error));
    }
    setBusy(false);
  };
  const copy = () =>
    navigator.clipboard.writeText(caption).then(
      () => setSaid('Caption copied.'),
      () => setSaid('The browser didn’t allow copying. Select the caption instead.'),
    );

  return (
    <Dialog title="Save a picture" open wide onClose={() => props.onClose()}>
      <Choice
        label="Size"
        value={size()}
        options={(Object.keys(SIZES) as Size[]).map((id) => [id, SIZES[id].name] as const)}
        onChange={(next) => setSize(() => next)}
      />
      <Toggle label="Scale bar" on={bar()} onChange={setBar} />
      <p class="faint">
        In the style and from the place that you see now. The bar is true for the middle of the
        picture; what is nearer looks a little larger.
      </p>
      <div class="button-row">
        <Button primary disabled={busy()} onClick={() => void save()}>
          {busy() ? 'Drawing…' : 'Save the picture'}
        </Button>
      </div>
      <section>
        <h3>Caption</h3>
        <p>{caption}</p>
        <Button onClick={() => void copy()}>Copy the caption</Button>
      </section>
      <p role="status">{said()}</p>
    </Dialog>
  );
}
