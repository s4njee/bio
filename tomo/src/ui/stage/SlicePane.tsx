import { createEffect, createMemo, createSignal, Show } from 'solid-js';
import { nameOf } from '../../body/families';
import { countOf } from '../../body/film';
import { useApp } from '../../state/app';
import { Button, IconButton } from '../primitives/Button';
import { SegmentedControl } from '../primitives/SegmentedControl';
import { ownersOf, tintsOf } from './paint';

/** The scan itself, where she is cut. */
export function SlicePane() {
  const app = useApp();
  let canvas!: HTMLCanvasElement;
  const way = createMemo(() => app.look().cut ?? 'top');
  const last = () => {
    const body = app.body();
    return body ? countOf(body, way()) - 1 : 998;
  };
  const [under, setUnder] = createSignal<string | null>(null);

  const draw = () => {
    const { body, scan } = app.parts();
    const look = app.now();
    if (!body || !scan || !look.cut) return;
    const image =
      app.isShadow() && look.cut !== 'top' && scan.shadow
        ? scan.shadow(look.cut)
        : scan.draw(
            look.cut,
            look.at[look.cut],
            app.momentNow(),
            app.subject().windows.find(({ value }) => value === look.window)!,
            look.isTinted ? tintsOf(body) : null,
            ownersOf(body, look),
          );
    canvas.width = image.width;
    canvas.height = image.height;
    canvas.getContext('2d')!.putImageData(image, 0, 0);
  };
  createEffect(
    () => [app.look(), app.scan(), app.isShadow(), app.body()?.film && app.moment()] as const,
    () => draw(),
  );

  /** What lies under the pointer. */
  const at = (event: { clientX: number; clientY: number }) => {
    const { body, scan } = app.parts();
    const { cut, at: slices } = app.now();
    if (!body || !scan || !cut) return null;
    const box = canvas.getBoundingClientRect();
    const [wide, high] = scan.shape(cut);
    // The picture is as large as it fits, in the middle of its box.
    const scale = Math.min(box.width / wide, box.height / high);
    const x = Math.floor((event.clientX - box.left - box.width / 2) / scale + wide / 2);
    const y = Math.floor((event.clientY - box.top - box.height / 2) / scale + high / 2);
    if (x < 0 || y < 0 || x >= wide || y >= high) return null;
    const spot = scan.spot(cut, slices[cut], app.momentNow(), x, y);
    if (!spot) return null;
    const { who, kept } = spot;
    return {
      id: who ? body.order[who - 1]! : null,
      hu: Math.round(scan.brightnessOf(kept) / 10) * 10,
    };
  };
  const look = (event: PointerEvent) => {
    const spot = app.isShadow() ? null : at(event);
    setUnder(
      spot &&
        (app.look().scan === 'torso'
          ? `${spot.id ? nameOf(spot.id) : guess(spot.hu)}, ${String(spot.hu).replace('-', '−')} HU`
          : spot.id
            ? nameOf(spot.id)
            : spot.hu < 62 && app.look().scan === 'brain'
              ? 'Liquid'
              : 'Something without a name here'),
    );
  };

  return (
    <section class="slice-pane" aria-label="The scan at the cut">
      <div class="slice-top">
        <SegmentedControl
          label="Where to cut from"
          options={app.subject().ways}
          value={way()}
          onChange={(next) => {
            app.setShadow(false);
            app.setCut(next);
          }}
        />
        <IconButton icon="close" label="End the cut" onClick={() => app.setCut(null)} />
      </div>
      <div class="slice-box">
        <canvas
          ref={canvas}
          class="slice"
          role="img"
          aria-label={
            app.isShadow() ? 'All slices added up, as an X-ray picture' : 'A slice of the scan'
          }
          onPointerMove={look}
          onPointerLeave={() => setUnder(null)}
          onClick={(event) => {
            if (app.isShadow()) return;
            const spot = at(event);
            app.choose(spot?.id ?? null, { keepsPanel: !spot?.id });
            look(event as unknown as PointerEvent);
          }}
        />
        <Show when={!app.scan()}>
          <Show
            when={app.scanTrouble()}
            fallback={
              <p class="loading" role="status">
                Loading the slices
              </p>
            }
          >
            <div class="notice" role="alert">
              <p>The slices didn’t load.</p>
              <Button onClick={() => app.loadSlices()}>Try again</Button>
            </div>
          </Show>
        </Show>
        <Show when={app.scan()}>
          <span class="slice-side">{app.subject().edges[way()][0]}</span>
          <span class="slice-side slice-right">{app.subject().edges[way()][1]}</span>
        </Show>
      </div>
      <p class="slice-under">
        {under() ?? (app.isShadow() ? 'All slices added up' : 'Point at a spot to see what it is')}
      </p>
      <Show when={!app.isShadow()}>
        <label class="slice-slider">
          <span>{app.subject().ends[way()][0]}</span>
          <input
            type="range"
            min="0"
            max={last()}
            step="1"
            value={app.look().at[way()]}
            aria-label="Where the cut is"
            onInput={(event) =>
              app.change({
                at: { ...app.now().at, [way()]: Number(event.currentTarget.value) },
              })
            }
          />
          <span>{app.subject().ends[way()][1]}</span>
        </label>
        <SegmentedControl
          label="Which shades are shown"
          options={app.subject().windows}
          value={app.look().window}
          onChange={(next) => app.change({ window: next })}
        />
      </Show>
    </section>
  );
}

/** What a spot without an outline probably is. */
export function guess(hu: number): string {
  if (hu < -700) return 'Air or gas';
  if (hu < -250) return 'Between air and tissue';
  if (hu < -40) return 'Mostly fat';
  if (hu < 120) return 'Soft tissue without a name here';
  return 'Something hard';
}
