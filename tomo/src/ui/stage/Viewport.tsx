import { createEffect, createMemo, createSignal, For, onSettled, Show, untrack } from 'solid-js';
import { familyOf, nameOf } from '../../body/families';
import { Color, Vector3 } from 'three';
import type { Body } from '../../body/load';
import type { Slicer } from '../../body/film';
import type { Way } from '../../body/scan';
import { levelOf } from '../../body/spine';
import { tellOf } from '../../body/spots';
import { subjectOf } from '../../body/subjects';
import { BodyEngine, type Cutting } from '../../engine';
import { useApp } from '../../state/app';
import { isMarked, type Look, muchOf } from '../../state/look';
import { Button, IconButton } from '../primitives/Button';
import { BeatBar } from './BeatBar';
import { SpotBar } from './SpotBar';
import { ownersOf, tintsOf } from './paint';
import { WayLegend } from './WayLegend';

/** Where each part goes when she is pulled apart. */
export function waysApart(
  body: Body,
  unit: number,
): (id: string) => readonly [number, number, number] {
  const at = (part: Body['parts'][number]) => {
    const [x, y, z] = part.middle.map((v, i) => (v - (body.size[i]! * body.mm) / 2) / unit);
    return [-x!, z!, y!] as const;
  };
  const middles = new Map<string, { sum: number; n: number }>();
  for (const part of body.parts) {
    const id = familyOf(part.id)?.id ?? '';
    const one = middles.get(id) ?? { sum: 0, n: 0 };
    middles.set(id, { sum: one.sum + at(part)[1], n: one.n + 1 });
  }
  const parts = new Map(body.parts.map((part) => [part.id, part]));
  return (id) => {
    const part = parts.get(id);
    const family = familyOf(id);
    if (!part || !family) return [0, 0, 0];
    const [x, y, z] = at(part);
    const { sum, n } = middles.get(family.id)!;
    // Those of one family also move away from each other a little. All of one vertebra stay together.
    const level = levelOf(id);
    const bone = level && !id.startsWith('spine_disc') && parts.get(`spine_body_${level}`);
    const up = level ? 0.42 * (bone ? at(bone)[1] : y) : 0.3 * (y - sum / n);
    if (family.apart) {
      const [left, high, front] = family.apart;
      // Both forearms are one piece, so they can only go up.
      const side = id === 'forearms' ? 0 : /_right/.test(id) ? -1 : 1;
      return [side * left, high + up, front];
    }
    const far = Math.hypot(x, z) || 1;
    return [(1.5 * x) / far, up, (1.5 * z) / far];
  };
}

/** The folds of one lobe differ a little, so that one can tell them apart. */
function colorOf(id: string): string {
  const family = familyOf(id);
  if (!family) return '#999999';
  if (family.group !== 'cortex') return family.color;
  const name = id.replace(/_(left|right)$/, '');
  let mix = 7;
  for (const letter of name) mix = (mix * 31 + letter.charCodeAt(0)) % 997;
  const { h, s, l } = new Color(family.color).getHSL({ h: 0, s: 0, l: 0 });
  const [turn, light] = [((mix % 7) - 3) / 3, ((mix % 11) - 5) / 5];
  return `#${new Color().setHSL(h + 0.018 * turn, s, l + 0.035 * light).getHexString()}`;
}

/** Where the slice is, in mm from the middle of the scan. */
export function cutAt(body: Body, way: Way, at: number): Omit<Cutting, 'picture'> {
  if (body.film) {
    const { corner, along, down } = body.film.ways[way].planes[at]!;
    const [a, u, v] = [new Vector3(...corner), new Vector3(...along), new Vector3(...down)];
    const normal = u.clone().cross(v).normalize().toArray();
    const corners = [a, a.clone().add(u), a.clone().add(u).add(v), a.clone().add(v)];
    return {
      way,
      at: 0,
      low: [0, 0, 0],
      high: [0, 0, 0],
      tilt: { normal, corners: corners.flatMap((one) => one.toArray()) },
    };
  }
  const { size, low } = body.slices;
  const { mm } = body;
  const [x, y, z] = body.size.map((n) => (n * mm) / 2) as [number, number, number];
  const here =
    way === 'top'
      ? (low[2] + at + 0.5) * mm - z
      : way === 'front'
        ? (low[1] + at + 0.5) * mm - y
        : x - (low[0] + size[0] - 1 - at + 0.5) * mm;
  return {
    way,
    at: here,
    low: [x - (low[0] + size[0]) * mm, low[2] * mm - z, low[1] * mm - y],
    high: [x - low[0] * mm, (low[2] + size[2]) * mm - z, (low[1] + size[1]) * mm - y],
  };
}

/** The 3D picture and what peels, pulls and cuts it. */
export function Viewport() {
  const app = useApp();
  let host!: HTMLDivElement;
  let note!: HTMLDivElement;
  let names!: HTMLDivElement;
  let engine: BodyEngine | null = null;
  let picture: HTMLCanvasElement | null = null;
  let drawn = '';
  const [isTurned, setTurned] = createSignal(false);
  const noteTurned = (on: boolean) => {
    setTurned(on);
    app.noteTurned(on);
  };
  const step = () => app.subject().steps[app.look().step]!;

  const paint = (look: Look, scan: Slicer, way: Way) => {
    const { body } = app.parts();
    const moment = app.momentNow();
    const key = [
      look.scan,
      way,
      look.at[way],
      look.window,
      look.isTinted,
      look.family,
      look.part,
      body!.film ? moment : 0,
    ].join();
    if (key === drawn && picture) return;
    drawn = key;
    const image = scan.draw(
      way,
      look.at[way],
      moment,
      subjectOf(look.scan).windows.find(({ value }) => value === look.window)!,
      look.isTinted ? tintsOf(body!) : null,
      ownersOf(body!, look),
    );
    if (!picture || picture.width !== image.width || picture.height !== image.height) {
      picture = document.createElement('canvas');
      picture.width = image.width;
      picture.height = image.height;
    }
    const context = picture.getContext('2d')!;
    context.putImageData(image, 0, 0);
    if (body!.film) {
      // Round, like what one sees through a pipe.
      const { width, height } = picture;
      context.globalCompositeOperation = 'destination-in';
      context.beginPath();
      context.arc(width / 2, height / 2, 0.36 * width, 0, 2 * Math.PI);
      context.fill();
      context.globalCompositeOperation = 'source-over';
    }
  };

  /** Above the middle of what belongs to each person. */
  const heads = createMemo(() => {
    const body = app.body();
    if (!body) return [];
    const [x, , z] = body.size.map((n) => (n * body.mm) / 2) as [number, number, number];
    return (app.subject().people ?? []).map(({ id, name }) => {
      const own = body.parts.filter((part) => part.id.endsWith(`_${id}`));
      const low = Math.min(...own.map((part) => part.low[0]!));
      const high = Math.max(...own.map((part) => part.high[0]!));
      const top = Math.max(...own.map((part) => part.high[2]!));
      return { name, at: [x - (low + high) / 2, top - z + 16, 0] as const };
    });
  });
  const nameThem = () => {
    if (!engine) return;
    untrack(heads).forEach(({ at }, i) => {
      const { x, y } = engine!.onScreen(at, 0.75);
      const label = names.children[i] as HTMLElement | undefined;
      if (label) label.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    });
  };
  createEffect(heads, () => nameThem(), { defer: true });

  const show = (instantly = false) => {
    const { body, scan, bundles } = app.parts();
    if (!engine || !body) return;
    const look = app.now();
    const { fibres, spotsAt } = subjectOf(look.scan);
    const marked = new Set(
      [...body.parts, ...(bundles ?? [])].map(({ id }) => id).filter((id) => isMarked(look, id)),
    );
    engine.show(
      // A part that is alone needs no light of its own.
      {
        much: (id) => muchOf(look, id),
        marked: look.isAlone && !look.hasFibres ? new Set() : marked,
        apart: look.apart,
        isGlass: app.hasGlass(),
        isByWay: !!fibres?.isOwn && !look.isByBundle,
        spots: look.spots,
      },
      instantly,
    );
    engine.setBeat(look.still, untrack(app.isSlow) ? 0.5 : 1, instantly);
    // The spots stand on a slice of their own.
    const cut = look.spots ? 'front' : look.cut;
    const at = look.spots ? { ...look.at, front: spotsAt! } : look.at;
    if (cut && scan) paint(look.spots ? { ...look, at, isTinted: false } : look, scan, cut);
    engine.setCut(
      cut && { ...cutAt(body, cut, at[cut]), picture: scan && picture ? picture : null },
    );
    engine.partAt = (u, v) => {
      if (!scan || !cut) return null;
      const [wide, high] = scan.shape(cut);
      const x = Math.min(wide - 1, Math.floor(u * wide));
      const y = Math.min(high - 1, Math.floor((1 - v) * high));
      const spot = scan.spot(cut, at[cut], app.momentNow(), x, y);
      return spot && { id: spot.who ? body.order[spot.who - 1]! : null };
    };
  };

  const start = () => {
    try {
      engine = new BodyEngine(host, {
        onHover(id, x, y) {
          note.hidden = !id;
          if (!id) return;
          const spot = /^spot-(\d+)$/.exec(id);
          note.textContent = spot
            ? tellOf(app.parts().field!.list[Number(spot[1])]!, app.now().spots ?? 'all')
            : nameOf(id);
          const box = host.getBoundingClientRect();
          const isLeft = x - box.left > box.width - 220;
          note.style.left = `${x - box.left + (isLeft ? -12 : 14)}px`;
          note.style.top = `${y - box.top + 14}px`;
          note.style.transform = isLeft ? 'translateX(-100%)' : '';
        },
        onClick: (id) => {
          if (!id?.startsWith('spot-')) app.choose(id, { keepsPanel: !id });
        },
        onDoubleClick: (id) => {
          if (id && !id.startsWith('spot-')) app.choose(id, { isNear: true });
        },
        onTurned: () => noteTurned(true),
        onDrawn: nameThem,
        onMoment(moment) {
          app.setMoment(moment);
          const { body, scan } = app.parts();
          const { cut, at } = app.now();
          if (!body?.film || !scan || !cut || !picture) return;
          // The film goes on with the beat.
          queueMicrotask(() => {
            paint(app.now(), scan, cut);
            engine?.setCut({ ...cutAt(body, cut, at[cut]), picture });
          });
        },
        onLost: () =>
          app.setTrouble(
            'The graphics card stopped drawing. That happens when it runs out of memory.',
          ),
      });
    } catch {
      app.setTrouble('This page needs WebGL 2, and this browser doesn’t offer it.');
      return;
    }
    engine.useLens(untrack(app.hasLens));
    engine.setWarmth(untrack(app.warmth));
    engine.run(untrack(app.isRunning));
    app.attach(engine, show);
    fill();
  };
  const fill = () => {
    const { body } = app.parts();
    if (!engine) return;
    if (!body) return engine.clear();
    const { setting } = subjectOf(app.now().scan);
    const away = waysApart(body, setting.unit);
    engine.setBody(body, setting, (id) => ({ color: colorOf(id), away: away(id) }));
    const { bundles, field } = app.parts();
    if (bundles && setting.isStaged) engine.setFibres(bundles);
    if (field && subjectOf(app.now().scan).spotsAt) engine.setSpots(field);
    picture = null;
    show(true);
    const look = app.now();
    if (look.cut) engine.face(look.cut);
    else engine.fit(true);
    if (look.spots) engine.faceSpots(true);
    if ((look.family || look.single) && !look.cut) app.approach();
    // Last of all: a link may say where to stand, and it outranks the framing above.
    const asked = app.takeAskedView();
    if (asked) engine.setView(asked);
    noteTurned(!!asked);
  };
  const stop = () => {
    app.attach(null);
    engine?.dispose();
    engine = null;
  };

  onSettled(() => {
    start();
    return stop;
  });
  createEffect(app.body, () => fill(), { defer: true });
  createEffect(app.scan, () => show(), { defer: true });

  const hasLegend = () => {
    const { hasFibres, spots, cut, window } = app.look();
    return !!app.subject().fibres?.isOwn && (hasFibres || !!spots || (!!cut && window === 'ways'));
  };

  const goBack = () => {
    const { cut, spots, single } = app.now();
    if (spots) engine?.faceSpots();
    else if (single && !cut) {
      app.change({ family: null, part: null, isAlone: false });
      app.approach();
    } else if (cut) engine?.face(cut);
    else engine?.fit();
    noteTurned(false);
  };

  return (
    <div class="viewport">
      <div
        ref={host}
        class="viewport-host"
        role="img"
        aria-label={`${app.subject().whose} ${app.subject().what} in 3D. ${app.seen().name}. ${app.seen().text}`}
      />
      <div ref={names} class="scene-labels">
        <For each={heads()}>{({ name }) => <span data-tone="strong">{name}</span>}</For>
      </div>
      <Show when={app.subject().people}>
        <p class="stage-warning">Not a diagnosis. This page was made by AI.</p>
      </Show>
      <div ref={note} class="hover-note" hidden />
      <Show when={!app.body() && !app.trouble()}>
        <p class="loading" role="status">
          Loading the {app.subject().what}
        </p>
      </Show>
      <Show when={app.trouble()}>
        {(text) => (
          <div class="notice" role="alert">
            <p>{text()}</p>
            <Button
              onClick={() => {
                stop();
                app.setTrouble(null);
                start();
                if (!app.parts().body) app.load();
              }}
            >
              Try again
            </Button>
          </div>
        )}
      </Show>
      <Show when={app.body() && app.subject().fibres && !app.look().spots}>
        <div class="stage-buttons">
          <button
            type="button"
            class="button fibre-button"
            aria-pressed={app.look().hasFibres ? 'true' : 'false'}
            onClick={() => {
              if (app.fibreTrouble()) return app.loadBundles();
              app.showFibres(!app.look().hasFibres);
            }}
          >
            <span class="fibre-dot" />
            {app.fibreTrouble()
              ? `${app.subject().fibres?.name ? 'That' : 'The fibres'} didn’t load. Try again`
              : app.look().hasFibres && !app.fibres()
                ? app.subject().fibres?.name
                  ? 'Loading'
                  : 'Loading the fibres'
                : (app.subject().fibres?.name ?? 'Nerve fibres')}
          </button>
          <Show when={app.subject().spotsAt}>
            <button type="button" class="button" onClick={() => app.showSpots('one')}>
              Where fibres cross
            </button>
          </Show>
        </div>
      </Show>
      <Show when={app.look().spots}>
        <SpotBar />
      </Show>
      <Show when={hasLegend()}>
        <WayLegend />
      </Show>
      <Show when={app.body()?.beat}>
        <BeatBar />
      </Show>
      <Show when={app.body()}>
        <div class="view-bar body-bar">
          <label class="bar-slider">
            <span>Peel</span>
            <input
              type="range"
              min="0"
              max={app.subject().steps.length - 1}
              step="1"
              value={app.look().step}
              aria-valuetext={step().name}
              onInput={(event) => app.peel(Number(event.currentTarget.value))}
            />
          </label>
          <label class="bar-slider">
            <span>Pull apart</span>
            <input
              type="range"
              min="0"
              max="100"
              step="1"
              value={Math.round(app.look().apart * 100)}
              aria-valuetext={`${Math.round(app.look().apart * 100)} percent`}
              onInput={(event) => app.pull(Number(event.currentTarget.value) / 100)}
            />
          </label>
          <button
            type="button"
            class="button cut-button"
            aria-pressed={app.look().cut ? 'true' : 'false'}
            onClick={() => app.setCut(app.look().cut ? null : 'top')}
          >
            {app.look().cut ? 'End the cut' : 'Cut'}
          </button>
          <Show when={isTurned()}>
            <IconButton icon="fit" label="Back to the first view" onClick={goBack} />
          </Show>
        </div>
      </Show>
    </div>
  );
}
