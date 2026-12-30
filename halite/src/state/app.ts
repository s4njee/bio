import { type Accessor, createContext, createSignal, useContext } from 'solid-js';
import { CommandBus, type HistoryState, type LogEntry, type Recorded } from '../commands/bus';
import type { CameraMove } from '../commands/types';
import {
  createEngine,
  type Engine,
  EngineError,
  type Hit,
  lookAlong,
  rotate,
  type Scene,
  START_VIEW,
  type Vec3,
  type View,
} from '../engine';
import { PATTERN_FILE } from '../model/pattern';
import { type Place, placeIn } from '../model/atoms';
import { buildScene } from '../model/scene';
import {
  activeObject,
  type CrystalObject,
  EMPTY_MODEL,
  type Model,
  type SavedCamera,
} from '../model/types';
import {
  fromText,
  pack,
  readAddress,
  type Session,
  SessionError,
  toText,
  unpack,
} from '../session/format';
import { BACKGROUND } from '../ui/theme/element-colors';
import { read, remember, rememberOpened } from './preferences';

export const TOPICS = [
  'about',
  'atoms',
  'packing',
  'planes',
  'diffraction',
  'build',
  'tours',
  'words',
  'lesson',
] as const;
export type Topic = (typeof TOPICS)[number];

export type EngineStatus =
  | { readonly kind: 'waiting' }
  | { readonly kind: 'starting' }
  | { readonly kind: 'ready' }
  | { readonly kind: 'failed'; readonly message: string }
  | { readonly kind: 'lost' };

export interface Pointed {
  readonly object: CrystalObject;
  readonly place: Place;
  readonly x: number;
  readonly y: number;
}

/** What clicking on atoms does. */
export type ClickMode = 'select' | 'measure' | 'plane';

export interface AppMenu {
  readonly place: Place | null;
  readonly x: number;
  readonly y: number;
}

export type App = ReturnType<typeof createApp>;

export function createApp() {
  // A crystal in a course page isn't where the reader was in the app.
  const isEmbedded = new URLSearchParams(window.location.search).has('embed');
  const [model, setModel] = createSignal<Model>(EMPTY_MODEL);
  const [log, setLog] = createSignal<readonly LogEntry[]>([]);
  const [pending, setPending] = createSignal({ count: 0, activity: '' });
  const [history, setHistory] = createSignal<HistoryState>({ undo: null, redo: null });
  const [status, setStatus] = createSignal<EngineStatus>({ kind: 'waiting' });
  const [pointed, setPointed] = createSignal<Pointed | null>(null);
  const [view, setView] = createSignal<View>(START_VIEW);
  const [topic, setTopic] = createSignal<Topic>('about');
  const [tour, setTour] = createSignal<{ id: string; asked: number } | null>(null);
  const [word, setWord] = createSignal<string | null>(null);
  const [panel, setPanel] = createSignal(true);
  const [mode, setMode] = createSignal<ClickMode>('select');
  /** Atoms that were clicked for a measurement or a plane that isn't finished. */
  const [picked, setPicked] = createSignal<readonly string[]>([]);
  const [menu, setMenu] = createSignal<AppMenu | null>(null);
  const [rocking, setRocking] = createSignal(false);
  const [notice, setNotice] = createSignal<string | null>(null);

  const files = new Map<string, string>();
  let engine: Engine | null = null;
  let host: HTMLElement | null = null;
  /** Moves that wait for the engine. */
  const waiting: CameraMove[] = [];
  let camera: SavedCamera = START_VIEW;
  const scenes = new WeakMap<CrystalObject, Scene>();

  const sceneOf = (object: CrystalObject, names: Model['names']): Scene => {
    let scene = scenes.get(object);
    if (!scene) scenes.set(object, (scene = buildScene(object, { names })));
    return scene;
  };

  const shown = (now: Model): CrystalObject[] => {
    const first = activeObject(now);
    const second = now.objects.find(({ name }) => name === now.beside);
    return [first, second].filter((one): one is CrystalObject => !!one);
  };

  /** How much of the world the view took in when everything was just in it. */
  let fittedHeight = 0;

  const draw = (now: Model) => {
    if (!engine) return;
    engine.setLook({ ...now.drawing, background: BACKGROUND });
    engine.setScenes(
      shown(now).map((object) => sceneOf(object, now.names)),
      { grow: true },
    );
    keepInView(300);
  };

  /** What has grown stays in view, also in a window that has become narrower. Someone who has come closer stays as close. */
  const keepInView = (ms: number) => {
    if (!engine) return;
    const { height } = engine.fitted();
    const ratio = height / fittedHeight;
    if (Number.isFinite(ratio) && Math.abs(ratio - 1) <= 0.04) return;
    fittedHeight = height;
    if (Number.isFinite(ratio)) engine.setView({ height: engine.getView().height * ratio }, ms);
  };

  /** Where the camera is on its way to. */
  let goal: { rotation: View['rotation']; until: number } | null = null;

  const move = (to: CameraMove) => {
    if (!engine) {
      waiting.push(to);
      return;
    }
    const turnTo = (rotation: View['rotation'], ms = 650) => {
      goal = { rotation, until: performance.now() + ms };
      engine!.setView({ ...engine!.fitted(), rotation }, ms);
    };
    switch (to.kind) {
      case 'fit':
        if (to.start) turnTo(START_VIEW.rotation);
        else engine.setView(engine.fitted(), 450);
        break;
      case 'along':
        turnTo(lookAlong(to.towards, to.up));
        break;
      case 'facing': {
        const now =
          goal && performance.now() < goal.until ? goal.rotation : engine.getView().rotation;
        const rotation = facing(now, to.normal);
        if (rotation) turnTo(rotation);
        break;
      }
      case 'to':
        engine.setView(to.camera, 650);
        break;
      case 'atom': {
        const object = activeObject(bus.model);
        const place = object && placeIn(object, to.key);
        if (!object || !place) return;
        const { centre } = sceneOf(object, bus.model.names);
        const offset = place.position.map((x, i) => x - centre[i]!) as unknown as View['offset'];
        engine.setView({ offset, height: 9 }, 500);
        break;
      }
      case 'rock':
        setRocking(to.on);
        engine.rock(to.on);
    }
  };

  const bus: CommandBus = new CommandBus(
    {
      camera: () => engine?.getView() ?? camera,
      file: (name) => files.get(name),
      show: (what, detail) => {
        // A step of a tour doesn't lead away from the tour.
        if (presenting) return;
        if (what === 'tours') {
          setTour(detail ? { id: detail, asked: Date.now() } : null);
        }
        setTopic(what as Topic);
        setPanel(true);
      },
      picture: async (options): Promise<string> => {
        const { savePicture } = await import('./pictures');
        return savePicture(need(), bus.model, options);
      },
    },
    {
      onModel: (now) => {
        setModel(now);
        setPicked([]);
        setPointed(null);
        setMenu(null);
        draw(now);
        save();
        const source = activeObject(now)?.source;
        if (source?.kind === 'library' && !isEmbedded) rememberOpened(source.id);
      },
      onCamera: move,
      onLog: (entry) =>
        setLog((all) => {
          const at = all.findIndex(({ id }) => id === entry.id);
          return at < 0
            ? [...all, entry].slice(-400)
            : all.map((one, i) => (i === at ? entry : one));
        }),
      onPending: (count, activity) => setPending({ count, activity }),
      onHistory: setHistory,
    },
  );

  let presenting = false;

  const need = (): Engine => {
    if (engine) return engine;
    throw new EngineError('The 3D view isn’t running.');
  };

  // ── Clicking ─────────────────────────────────────────────────────────────

  const placeAt = (hit: Hit | null): { object: CrystalObject; place: Place } | null => {
    const object = hit && shown(bus.model)[hit.pane];
    const place = object && placeIn(object, hit.key);
    return place ? { object, place } : null;
  };

  const click = (hit: Hit | null, event: PointerEvent) => {
    setMenu(null);
    const found = placeAt(hit);
    const active = activeObject(bus.model);
    if (!active) return;
    if (!found) {
      if (active.view.selection && mode() === 'select') void bus.run('select none');
      setPicked([]);
      return;
    }
    const { object, place } = found;
    if (object !== active) {
      void bus.run(`show ${object.name}`);
      return;
    }
    if (mode() === 'select') {
      const { selection } = active.view;
      const add = event.shiftKey || event.metaKey || event.ctrlKey;
      const parts = selection ? selection.split(/\s*,\s*/) : [];
      const next = !add
        ? [place.key]
        : parts.includes(place.key)
          ? parts.filter((part) => part !== place.key)
          : [...parts, place.key];
      void bus.run(`select ${next.join(', ') || 'none'}`);
      if (!add) setTopic((now) => (now === 'about' ? 'atoms' : now));
      return;
    }
    const chosen = [...picked().filter((key) => key !== place.key), place.key];
    const wanted = mode() === 'plane' ? 3 : 2;
    if (chosen.length < wanted) {
      setPicked(chosen);
      return;
    }
    setPicked([]);
    void bus.run(
      mode() === 'plane' ? `through ${chosen.join(' ')}` : `measure ${chosen.join(' ')}`,
    );
  };

  // ── Starting ─────────────────────────────────────────────────────────────

  const start = async (element: HTMLElement) => {
    host = element;
    if (engine || status().kind === 'starting') return;
    setStatus({ kind: 'starting' });
    try {
      const made = await createEngine(element, {
        onHover: (hit, x, y) => {
          const found = placeAt(hit);
          setPointed(found && { ...found, x, y });
        },
        onClick: click,
        onDoubleClick: (hit) => {
          const found = placeAt(hit);
          if (found) move({ kind: 'atom', key: found.place.key });
          else move({ kind: 'fit' });
        },
        onMenu: (hit, x, y) => {
          setPointed(null);
          setMenu({ place: placeAt(hit)?.place ?? null, x, y });
        },
        onView: (now) => {
          camera = now;
          setView(now);
        },
        onResize: () => keepInView(0),
        onLost: () => {
          engine = null;
          made.dispose();
          setStatus({ kind: 'lost' });
        },
      });
      engine = made;
      made.setView(camera);
      setStatus({ kind: 'ready' });
      draw(bus.model);
      if (waiting.length === 0)
        made.setView({ ...made.fitted(), ...(isMoved(camera) ? camera : {}) });
      // The first view needn't travel from anywhere.
      waiting
        .splice(0)
        .forEach((one) => (one.kind === 'fit' ? made.setView(made.fitted()) : move(one)));
    } catch (error) {
      if (!(error instanceof EngineError)) console.error(error);
      const message = error instanceof Error ? error.message : String(error);
      setStatus({ kind: 'failed', message });
    }
  };

  const restart = () => {
    const element = host;
    if (!element) return;
    engine?.dispose();
    engine = null;
    setStatus({ kind: 'waiting' });
    // The status is only read again once the page has taken note of it.
    setTimeout(() => void start(element));
  };

  // ── Sessions ─────────────────────────────────────────────────────────────

  const session = (withFiles: boolean): Session => ({
    commands: bus.recorded,
    camera: engine?.getView() ?? camera,
    files: withFiles
      ? Object.fromEntries(
          [...files].filter(([name]) => bus.recorded.some(({ text }) => text.includes(name))),
        )
      : {},
  });

  let saving: ReturnType<typeof setTimeout> | undefined;
  const save = () => {
    if (isEmbedded) return;
    clearTimeout(saving);
    saving = setTimeout(() => {
      if (bus.model.objects.length > 0) remember('last', toText(session(true)));
    }, 800);
  };

  const openSession = async (one: Session, title: string): Promise<boolean> => {
    for (const [name, text] of Object.entries(one.files)) files.set(name, text);
    const worked = await bus.open(title, one.commands);
    move(one.camera ? { kind: 'to', camera: one.camera } : { kind: 'fit' });
    const { title: heading, questions } = bus.model.lesson;
    if (heading || questions.length > 0) {
      setTopic('lesson');
      setPanel(true);
    }
    return worked;
  };

  const failSoftly = (error: unknown) => {
    if (!(error instanceof SessionError)) throw error;
    setNotice(error.message);
    bus.report(error);
  };

  const followAddress = async (): Promise<void> => {
    try {
      const asked = readAddress(window.location.hash);
      if (!asked) return;
      if (asked.kind === 'session')
        await openSession(fromText(await unpack(asked.packed)), 'the shared view');
      else if (asked.kind === 'tour') await bus.run(`tour ${asked.name}`);
      else await bus.run(`open "${asked.name}"`);
    } catch (error) {
      failSoftly(error);
    }
  };

  const openFiles = async (all: readonly File[]): Promise<void> => {
    for (const file of all) {
      if (file.size > 20e6) {
        bus.report(new SessionError(`${file.name} is too large to be a crystal structure.`));
        continue;
      }
      const text = await file.text();
      if (/\.(halite|json)$/i.test(file.name)) {
        try {
          await openSession(fromText(text), file.name);
        } catch (error) {
          failSoftly(error);
        }
        continue;
      }
      if (/\.txt$/i.test(file.name)) {
        await bus.run(text);
        continue;
      }
      const name = file.name.replaceAll('"', '');
      files.set(name, text);
      const isPattern = PATTERN_FILE.test(name);
      await bus.run(isPattern ? `pattern measured "${name}"` : `open "${name}"`);
    }
  };

  const active: Accessor<CrystalObject | null> = () => activeObject(model());

  return {
    model,
    log,
    pending,
    history,
    status,
    pointed,
    view,
    topic,
    tour,
    word,
    panel,
    mode,
    picked,
    menu,
    rocking,
    notice,
    setPanel,
    setTopic,
    setMenu,
    setNotice,
    setMode: (next: ClickMode) => {
      setPicked([]);
      setMode(() => next);
    },
    active,
    busy: () => pending().count > 0 || status().kind === 'starting',
    /** Run typed commands, or those of a button. */
    run: (text: string, options?: { merge?: string }) => bus.run(text, options),
    /** Show commands from nothing, as a step of a tour. */
    present: async (title: string, commands: readonly string[], merge: string) => {
      presenting = true;
      const worked = await bus.open(
        title,
        commands.map((text): Recorded => ({ text })),
        { moves: 0, merge, quiet: true },
      );
      presenting = false;
      return worked;
    },
    /** What was done, one command on each line. */
    script: () => bus.recorded.map(({ text }) => text).join('\n'),
    recorded: () => bus.recorded,
    explain: (name: string) => {
      setWord(name);
      setTopic('words');
      setPanel(true);
    },
    openTopic: (next: Topic) => {
      if (next !== 'tours') setTour(null);
      setTopic(next);
      setPanel(true);
    },
    chooseTour: (id: string | null) => setTour(id === null ? null : { id, asked: Date.now() }),
    start,
    restart,
    move,
    engine: () => engine,
    openFiles,
    followAddress,
    /** Text files that commands open by name. */
    addFile: (name: string, text: string) => files.set(name, text),
    sessionText: () => toText(session(true)),
    /** An address that shows the same, and whether files from this computer are missing in it. */
    link: async () => ({
      address: `${window.location.href.replace(/#.*$/, '')}#s=${await pack(toText(session(false)))}`,
      leavesOut: bus.model.objects
        .filter(({ source }) => source.kind === 'file')
        .map(({ name }) => name),
    }),
    /** Back to the start page. What was open can be got back from there, or by undoing. */
    goHome: async () => {
      setTour(null);
      setMenu(null);
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      if (bus.model.objects.length === 0) return;
      clearTimeout(saving);
      remember('last', toText(session(true)));
      await bus.run('close all');
    },
    last: () => read('last'),
    openLast: async () => {
      const text = read('last');
      if (!text) return;
      try {
        await openSession(fromText(text), 'where you left off');
      } catch (error) {
        failSoftly(error);
      }
    },
  };
}

/** Turns a view until a plane is seen well from the front, or returns null if it is already. */
function facing(rotation: View['rotation'], normal: Vec3): View['rotation'] | null {
  const back: View['rotation'] = [-rotation[0], -rotation[1], -rotation[2], rotation[3]];
  const viewer = rotate(back, [0, 0, 1]);
  const along = viewer.reduce((sum, x, i) => sum + x * normal[i]!, 0);
  if (Math.abs(along) > 0.42) return null;
  // Not quite from the front, as the plane would then hide that it is one.
  const sign = along < 0 ? -1 : 1;
  const towards = viewer.map((x, i) => -(x + 0.8 * sign * normal[i]!)) as unknown as Vec3;
  return lookAlong(towards, rotate(back, [0, 1, 0]));
}

const isMoved = (camera: SavedCamera) => camera !== START_VIEW;

export const AppContext = createContext<App>();

export function useApp(): App {
  return useContext(AppContext);
}
