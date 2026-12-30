import { createContext, createSignal, useContext } from 'solid-js';
import {
  createEngine,
  type Engine,
  EngineError,
  type Hit,
  type Scene,
  seenFrom,
  type View,
} from '../engine';
import { invert, rotate } from '../engine/camera';
import { MOLECULES } from '../molecules/molecules';
import shapesFile from '../molecules/shapes.json?url';
import { sceneOf, type SceneSpec } from '../scenes';
import { onPath, showFilm } from '../scenes/film';
import { type Choreography, motionOf } from '../scenes/motion';
import { pointIn } from '../scenes/pointing';
import type { V3 } from '../scenes/turns';
import { read, remember } from './preferences';
import { CardSim, GATHERS } from '../sim/card-sim';
import { READING, type Reading, SETTLING, Spread } from '../sim/spread';
import { activeOf, cardSetupOf, membersOf } from './card-setup';
import { STEP } from '../sim/world';
import type { FromWorker, Stage, StageCard, StageGroup, ToWorker } from '../worker/messages';
import { GROUNDS, looksFor, toRgb } from './colors';
import { opened, readLink, type Settings, START, writeLink } from './record';

export type Topic = 'intro' | 'molecule' | 'crowding' | 'learn';

export type Status =
  | { readonly kind: 'waiting' | 'starting' | 'building' | 'ready' | 'lost' }
  | { readonly kind: 'failed'; readonly message: string };

/** What was clicked: a kind, and maybe one molecule of it. */
export interface Chosen {
  readonly molecule: string;
  readonly hit: Hit | null;
}

export interface Pointed {
  readonly molecule: string;
  readonly x: number;
  readonly y: number;
}

/** How fast something was at one crowding. */
export interface Result {
  readonly molecule: string;
  /** Part of the volume that was filled. */
  readonly filled: number;
  /** In nm²/ns. */
  readonly coefficient: number;
  readonly error: number;
}

interface Past {
  readonly settings: Settings;
  readonly view: View | null;
  /** What was done next, for the tooltip of Undo. */
  readonly label: string;
}

/** Nanoseconds that pass in one second. */
export const SPEEDS = [
  { value: '6', label: 'Slow' },
  { value: '30', label: 'Normal' },
  { value: '120', label: 'Fast' },
] as const;
export type Speed = (typeof SPEEDS)[number]['value'];

/** How long after the card takes over its cells are looked at, in milliseconds. */
const CHECK_MS = 4000;

/** More steps than this for one picture would make it stutter. */
const MOST_STEPS = 12;
/**
 * How long a batch of steps may take the worker. While it works, the picture stands still, so a
 * long batch arrives as a jump. In a crowded place one step is as much as there is time for.
 */
const BATCH_MS = 45;
/** Pictures narrower than this have the steps below each other, in pixels. */
const NARROW = 600;
/** Places that the trace of a molecule keeps, and steps from one to the next. */
const TRACE = 700;
const TRACE_EVERY = 2;
const TRACE_KEY = 'trace';
/** Those that are common and small are measured best. */
const MEASURED_FIRST = ['eftu', 'cytc', 'adk', 'mbp'];

export const reducedMotion = (): boolean =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export type App = ReturnType<typeof createApp>;

/** What people see when they come without a link. */
const FIRST_PLACE = 'nucleus';

export function createApp() {
  // Signals show a change only after the current work, so what is true now is also kept here.
  let now: Settings = START;
  const [settings, setSettings] = createSignal<Settings>(START);
  const [history, setHistory] = createSignal<{ undo: string | null; redo: string | null }>({
    undo: null,
    redo: null,
  });
  const [status, setStatus] = createSignal<Status>({ kind: 'waiting' });
  const [stage, setStage] = createSignal<Stage | null>(null);
  const [view, setView] = createSignal<View>(seenFrom(0, 0, 100));
  const [running, setRunning] = createSignal(false);
  const [speed, setSpeedSignal] = createSignal<Speed>('30');
  const [pace, setPace] = createSignal(0);
  const [time, setTime] = createSignal(0);
  const [pointed, setPointed] = createSignal<Pointed | null>(null);
  const [chosen, setChosen] = createSignal<Chosen | null>(null);
  const [topic, setTopic] = createSignal<Topic>('intro');
  const [panel, setPanel] = createSignal(true);
  const [word, setWord] = createSignal<string | null>(null);
  const [tour, setTour] = createSignal<number | null>(null);
  const [watched, setWatched] = createSignal<string | null>(null);
  const [reading, setReading] = createSignal<Reading | null>(null);
  const [results, setResults] = createSignal<readonly Result[]>([]);
  /** Where the film of this place is, from 0 to 1. */
  const [phase, setPhase] = createSignal(0);
  /** Whether the molecules of a reaction have name tags. */
  const [tagged, setTagged] = createSignal(read('tags') !== 'off');
  const [notice, setNotice] = createSignal<string | null>(null);

  const past: Past[] = [];
  const future: Past[] = [];
  let engine: Engine | null = null;
  let host: HTMLElement | null = null;
  let current: Stage | null = null;
  let groups = new Map<string, StageGroup & { places: Float32Array }>();
  let marked: Chosen | null = null;
  let watching: string | null = null;
  let isRunning = false;
  let nsPerSecond = 30;
  let filmAt = 0;
  let motion: Choreography | null = null;
  /** Balls that a motion has moved, by the shape they are of. */
  let moved = new Map<string, Float32Array>();

  // ── The worker ───────────────────────────────────────────────────────────

  let worker: Worker | null = null;
  let ticket = 0;
  let isWaiting = false;
  /** The crowding that the worker knows. */
  let crowdSent = 1;
  let owed = 0;
  let lastFrame = 0;
  /** Where the next scene is to be seen from, instead of its own first view. */
  let wantedView: View | null = null;
  let pacing = { wall: 0, time: 0 };
  /** When the last batch was asked for, how many steps it was, and how long one step takes. */
  let asked = { at: 0, steps: 0 };
  let msPerStep = 4;

  // ── The card ─────────────────────────────────────────────────────────────

  /** The jostling on the graphics card, where the scene and the card allow it. */
  let sim: CardSim | null = null;
  let wantCard = true;
  let starting = false;
  /** The rooms and the solid balls, as the worker baked them for the card. */
  let held: StageCard | null = null;
  /** Nanoseconds the card has stepped through. */
  let simTime = 0;
  /** The places as they last came from the worker, which is where the card carries on from. */
  let latest: Float32Array | null = null;
  let snapping = false;
  let measuring = false;
  let timing = false;
  /** The measurement of how fast one kind spreads, while the card does the stepping. */
  let spread: Spread | null = null;
  let simWait = 0;
  let sinceReading = 0;

  const tell = (message: ToWorker) => worker?.postMessage(message);

  const listenTo = (message: FromWorker) => {
    if (message.id !== ticket) return;
    if (message.type === 'failed') {
      setStatus({ kind: 'failed', message: message.message });
      return;
    }
    if (message.type === 'opened') {
      isWaiting = false;
      showStage(message.stage);
      return;
    }
    if (message.type === 'card') {
      held = message.card;
      void startCard();
      return;
    }
    isWaiting = false;
    latest = message.places;
    // Once the card has taken over, what the worker still had on its way is old news.
    if (sim) return;
    place(message.places);
    void startCard();
    const wall = performance.now();
    // How heavy a step is here, so that the next batch is one the worker can answer in time.
    if (asked.steps > 0 && asked.at > 0) {
      msPerStep = 0.7 * msPerStep + (0.3 * (wall - asked.at)) / asked.steps;
      asked = { at: 0, steps: 0 };
    }
    if (wall - pacing.wall > 500) {
      if (pacing.wall > 0 && message.time > pacing.time) {
        setPace((1000 * (message.time - pacing.time)) / (wall - pacing.wall));
      }
      pacing = { wall, time: message.time };
      setTime(message.time);
      // One of the molecule before may still have been on its way.
      if (message.reading && message.watched === watching) noteReading(message.reading);
    }
    // The worker is free again; waiting for the next picture would only make the motion jerkier.
    stepOn();
    // Something may have changed while this was on its way.
    if (!isRunning && crowdSent !== now.crowding) pump(0);
  };

  /**
   * Asks the worker for as many steps as it can answer within a picture or two, and no sooner
   * than it is free: in a crowded place that is one step, which keeps the motion even.
   */
  const stepOn = () => {
    if (!isRunning) return;
    if (sim) {
      stepOnCard();
      return;
    }
    if (isWaiting) return;
    const most = Math.max(1, Math.min(MOST_STEPS, Math.round(BATCH_MS / msPerStep)));
    const steps = Math.min(most, Math.floor(owed / STEP));
    // What a slow computer can't do in time is let go.
    if (steps === 0) {
      owed = Math.min(owed, most * STEP);
      return;
    }
    owed -= steps * STEP;
    pump(steps);
  };

  /** Asks for the next places, unless an answer is still on its way. */
  const pump = (steps: number) => {
    if (isWaiting || !current) return;
    if (crowdSent !== now.crowding) {
      crowdSent = now.crowding;
      setReading(null);
      tell({ type: 'crowd', id: ticket, crowding: crowdSent });
    }
    isWaiting = true;
    asked = { at: performance.now(), steps };
    tell({ type: 'step', id: ticket, steps });
  };

  const place = (places: Float32Array, onCard = false) => {
    let at = 0;
    for (const group of groups.values()) {
      if (group.usual === null) continue;
      const mine = places.subarray(at, at + group.places.length);
      at += group.places.length;
      group.places = mine;
      // What the card has drawn is already there: only picking needs to be told.
      if (onCard) engine?.notePlaces(group.key, mine);
      else engine?.setPlaces(group.key, mine);
    }
    if (marked?.hit && !acts(marked.hit)) follow(marked.hit);
  };

  /**
   * Moves the jostling to the graphics card, carrying on from where the worker left off. It waits
   * for both the rooms from the worker and a set of places to begin from.
   */
  const startCard = async () => {
    const found = engine?.card();
    if (sim || starting || !found || !current || !latest || !held?.good || !wantCard) return;
    const setup = cardSetupOf(current, held, found.slotOf, latest, now.crowding);
    if (!setup) return;
    const mine = ticket;
    starting = true;
    try {
      const made = await CardSim.open(found.device, found.places, setup);
      // Another place may have been opened while the card was being set up.
      if (mine !== ticket || !wantCard) made.dispose();
      else {
        sim = made;
        simTime = time();
        msPerStep = 1;
        watchOnCard();
        window.setTimeout(() => void checkCard(), CHECK_MS);
      }
    } catch (error) {
      // Anything the card can't do leaves the jostling where it was.
      console.warn('The molecules keep jostling on the processor.', error);
    } finally {
      starting = false;
    }
  };

  /**
   * A cell that holds more molecules than the card kept room for would leave some pairs unbumped.
   * It is rare, and the answer to it is to begin again with more room and carry on where we are.
   */
  const checkCard = async () => {
    if (!sim || !engine) return;
    const over = await sim.readOverflow();
    if (over === 0 || !sim || !current || !held) return;
    const got = await sim.readPlaces();
    const found = engine.card();
    const wider = sim.capacity * 2;
    if (!got || !found) return;
    const setup = cardSetupOf(current, held, found.slotOf, got, now.crowding);
    sim.dispose();
    sim = null;
    if (!setup) return;
    try {
      sim = await CardSim.open(found.device, found.places, setup, wider);
      watchOnCard();
      window.setTimeout(() => void checkCard(), CHECK_MS);
    } catch (error) {
      console.warn('The molecules go back to jostling on the processor.', error);
    }
  };

  const stopCard = () => {
    sim?.dispose();
    sim = null;
    held = null;
    spread = null;
    latest = null;
    snapping = false;
    measuring = false;
  };

  /** One batch of steps on the card, as many as it can take between two pictures. */
  const stepOnCard = () => {
    if (!sim || !current) return;
    if (crowdSent !== now.crowding) recrowd();
    // Every step is measured, so the next one waits until the last one has been read back.
    if (measuring) return;
    const measured = spread !== null && simWait <= 0;
    const most = Math.min(
      measured ? GATHERS : MOST_STEPS,
      Math.max(1, Math.round(BATCH_MS / msPerStep)),
    );
    const asking = Math.min(most, Math.floor(owed / STEP));
    if (asking === 0) {
      owed = Math.min(owed, most * STEP);
      return;
    }
    const steps = sim.step(asking, STEP, measured);
    owed -= steps * STEP;
    simTime += steps * STEP;
    if (simWait > 0) simWait -= steps;
    noteTime();
    timeCard(steps);
    void snapshot();
    if (measured) void measure(steps);
  };

  /** How long the card takes for one step, so that a batch never outlasts a picture or two. */
  const timeCard = (steps: number) => {
    const found = engine?.card();
    if (!found || timing) return;
    timing = true;
    const at = performance.now();
    void found.device.queue.onSubmittedWorkDone().then(() => {
      msPerStep = 0.7 * msPerStep + (0.3 * (performance.now() - at)) / steps;
      timing = false;
    });
  };

  const noteTime = () => {
    const wall = performance.now();
    if (wall - pacing.wall <= 500) return;
    if (pacing.wall > 0 && simTime > pacing.time) {
      setPace((1000 * (simTime - pacing.time)) / (wall - pacing.wall));
    }
    pacing = { wall, time: simTime };
    setTime(simTime);
  };

  /** Reads the places back from the card, so that the pointer knows what it rests on. */
  const snapshot = async () => {
    if (!sim || snapping) return;
    snapping = true;
    try {
      const got = await sim.readPlaces();
      if (got && sim) place(got, true);
    } finally {
      snapping = false;
    }
  };

  /** Reads back where the molecules that are measured have got to, one step at a time. */
  const measure = async (steps: number) => {
    if (!sim || !spread || measuring) return;
    measuring = true;
    try {
      const got = await sim.readSamples(steps);
      if (!got || !sim || !spread) return;
      const many = got.length / (4 * steps);
      // Another kind may have been watched while this was read back: those places are not ours.
      if (many !== spread.molecules) return;
      const into = new Float64Array(3 * many);
      for (let step = 0; step < steps; step++) {
        const at = 4 * many * step;
        for (let k = 0; k < many; k++) {
          into[3 * k] = got[at + 4 * k]!;
          into[3 * k + 1] = got[at + 4 * k + 1]!;
          into[3 * k + 2] = got[at + 4 * k + 2]!;
        }
        spread.add(into);
        if (++sinceReading >= READING) {
          sinceReading = 0;
          noteReading(spread.read());
        }
      }
    } finally {
      measuring = false;
    }
  };

  /** Which molecules the card gathers up for the measurement. */
  const watchOnCard = () => {
    if (!sim || !current) return;
    spread = null;
    sinceReading = 0;
    simWait = SETTLING;
    const members = watching ? membersOf(current, watching, activeOf(current, now.crowding)) : null;
    sim.watch(members);
    if (members && members.length > 0) spread = new Spread(members.length);
  };

  /** Lets as many molecules take part as the crowding asks for, and lets go what then overlaps. */
  const recrowd = () => {
    if (!sim || !current) return;
    crowdSent = now.crowding;
    setReading(null);
    sim.setActive(activeOf(current, crowdSent));
    sim.settle();
    watchOnCard();
    void snapshot();
  };

  // ── What happens over and over ───────────────────────────────────────────

  const film = () => spec()?.film;

  /** Whether the film moves it, and not the water. */
  const acts = ({ group }: Hit) => {
    const one = groups.get(group);
    return Boolean(one?.frames) || (motion !== null && one?.usual === null);
  };

  /** Shows a moment of the film, from 0 to 1. */
  const showMoment = (at: number) => {
    filmAt = ((at % 1) + 1) % 1;
    motion?.(filmAt, {
      setPlaces: (key, places) => {
        groups.get(key)!.places = places;
        engine?.setPlaces(key, places);
      },
      setBeads: (key, beads) => {
        moved.set(groups.get(key)!.shape, beads);
        engine?.setBeads(key, beads);
      },
    });
    for (const group of groups.values()) {
      if (!group.frames) continue;
      showFilm(group.frames, filmAt, group.places, group.endless);
      engine?.setPlaces(group.key, group.places);
    }
    if (marked?.hit && acts(marked.hit)) follow(marked.hit);
    setPhase(filmAt);
  };

  /** Where a name tag points to right now, or null if that is not there. */
  const pointAt = (id: string): V3 | null => {
    const at = phase();
    if (!current) return null;
    const path = current.points[id];
    if (path) return onPath(path, at);
    return pointIn(current, id, {
      places: (key) => groups.get(key)!.places,
      beads: (shape) => moved.get(shape) ?? current!.shapes[shape]!.beads,
    });
  };

  /** The film has a clock of its own, which the speed only nudges. */
  const playOn = (seconds: number) => {
    const one = film();
    if (one && current) showMoment(filmAt + (seconds * Math.sqrt(nsPerSecond / 30)) / one.seconds);
  };

  const noteReading = (one: Reading) => {
    setReading(one);
    const { result } = one;
    const molecule = watching;
    if (!result || !molecule || !current) return;
    const filled = Math.round(100 * current.usual * crowdSent) / 100;
    setResults((all) => [
      ...all.filter((old) => old.molecule !== molecule || old.filled !== filled),
      { molecule, filled, coefficient: result.coefficient, error: result.coefficientError },
    ]);
  };

  // ── The path of one molecule ─────────────────────────────────────────────

  const trace = new Float32Array(8 * TRACE);
  let traced = 0;
  let sinceTrace = 0;

  const forgetTrace = () => {
    trace.fill(0);
    for (let i = 0; i < TRACE; i++) trace[8 * i + 7] = 1;
    traced = 0;
    engine?.setPlaces(TRACE_KEY, trace);
  };

  const follow = ({ group, index }: Hit) => {
    const places = groups.get(group)?.places;
    if (!places) return;
    if (places[8 * index + 3] === 0 && groups.get(group)?.usual !== null) {
      // It is at the edge, or was taken out by the crowding slider.
      return;
    }
    if (++sinceTrace < TRACE_EVERY || !isRunning) return;
    sinceTrace = 0;
    const at = 8 * (traced++ % TRACE);
    trace.set(places.subarray(8 * index, 8 * index + 3), at);
    trace[at + 3] = 1;
    engine?.setPlaces(TRACE_KEY, trace);
  };

  // ── Drawing ──────────────────────────────────────────────────────────────

  const showStage = (next: Stage) => {
    current = next;
    groups = new Map(
      next.groups.map((one) => [
        one.key,
        // The film draws into its own places.
        one.frames ? { ...one, places: one.places.slice() } : { ...one },
      ]),
    );
    filmAt = film()?.poster ?? 0;
    motion = motionOf(next);
    moved = new Map();
    setStage(next);
    setStatus({ kind: 'ready' });
    pacing = { wall: 0, time: 0 };
    simTime = 0;
    setTime(0);
    watch(
      MEASURED_FIRST.find((id) => next.groups.some((g) => g.molecule === id && g.usual !== null)) ??
        null,
    );
    if (!engine) return;
    const scene: Scene = {
      size: next.size,
      groups: [
        ...next.groups.map(({ key, shape, places, joined, tremble, crowd, usual }) => ({
          key,
          body: next.shapes[shape]!,
          places,
          joined,
          tremble,
          crowd,
          front: usual === null ? ('never' as const) : ('marked' as const),
        })),
        {
          key: TRACE_KEY,
          body: { beads: new Float32Array([0, 0, 0, 0.42]), parts: new Uint8Array(1), reach: 0.42 },
          places: trace,
          joined: true,
          tremble: 0,
          crowd: false,
          front: 'always',
        },
      ],
    };
    engine.setScene(scene);
    engine.setFlat(spec()?.flat === true);
    if (film()) showMoment(filmAt);
    choose(null);
    draw();
    engine.setView(wantedView ?? firstView());
    wantedView = null;
    engine.run(isRunning);
    // The crowd may have been changed while the place was being filled.
    if (crowdSent !== now.crowding) pump(0);
    // The card can take the stepping over once it knows the rooms, which takes the worker a moment.
    if (wantCard && engine.card()) tell({ type: 'card', id: ticket });
  };

  const spec = (): SceneSpec | undefined => (now.scene ? sceneOf(now.scene) : undefined);

  /** So that a narrow window shows about as much from side to side as a wide one. */
  const firstView = (): View => {
    const [turn, tip, height] = spec()?.view ?? [0, 0, 100];
    const aspect = engine && engine.height > 0 ? engine.width / engine.height : 1.5;
    const wide = spec()?.across ?? 0.8 * (current?.size[0] ?? 150);
    const view = seenFrom(turn, tip, Math.max(height, wide / Math.max(0.3, aspect)));
    if (!film() || !engine || engine.width >= NARROW) return view;
    const high = 1.2 * view.height;
    // On a phone the steps cover the lower part, so the scene is a bit higher and smaller.
    const [x, y, z] = rotate(invert(view.rotation), [0, -0.18 * high, 0]);
    const [a, b, c] = view.offset;
    return { ...view, height: high, offset: [a + x, b + y, c + z] };
  };

  const draw = () => {
    if (!engine || !current) return;
    const { style, outlines, shadows, lamp, daylight, lens, cut, clear, focus, hidden } = now;
    const looks = looksFor(
      current.groups.map(({ key, molecule, shape }) => ({
        key,
        molecule,
        hasNucleic: current!.shapes[shape]!.parts.some((part) => part >= 8),
      })),
      style,
      // A link can name something that isn't here.
      focus && current.groups.some(({ molecule }) => molecule === focus) ? focus : null,
      hidden,
    );
    const bright = toRgb(
      style === 'painting' ? '#b3261e' : style === 'grey' ? '#c0392b' : '#fff3d0',
    );
    looks.set(TRACE_KEY, {
      colors: Array.from({ length: 16 }, () => bright),
      shown: 'yes',
      own: true,
    });
    engine.setLooks(looks);
    engine.setLook({
      style,
      outlines,
      shadows,
      lamp,
      daylight,
      lens,
      cut,
      clear,
      background: toRgb(GROUNDS[style]),
    });
  };

  // ── Changing something ───────────────────────────────────────────────────

  const tellHistory = () =>
    setHistory({ undo: past.at(-1)?.label ?? null, redo: future.at(-1)?.label ?? null });

  const apply = (next: Settings, at: View | null = null) => {
    const before = now;
    now = next;
    setSettings(next);
    if (next.scene !== before.scene) {
      wantedView = at;
      openScene();
    } else {
      draw();
      if (next.crowding !== before.crowding) {
        if (sim) recrowd();
        else if (!isRunning) pump(0);
      }
    }
    saveAddress();
  };

  let lastMerge = { key: '', at: 0 };

  /** The one way in which settings change. Steps with the same `merge` in a row are one for Undo. */
  const change = (patch: Partial<Settings>, label: string, merge = '') => {
    const next = { ...now, ...patch };
    if ((Object.keys(patch) as (keyof Settings)[]).every((key) => now[key] === next[key])) return;
    const at = performance.now();
    if (!merge || merge !== lastMerge.key || at - lastMerge.at > 1500) {
      past.push({ settings: now, view: engine && current ? engine.getView() : null, label });
      if (past.length > 100) past.shift();
    }
    lastMerge = { key: merge, at };
    future.length = 0;
    apply(next);
    tellHistory();
  };

  const go = (from: Past[], to: Past[]) => {
    const step = from.pop();
    if (!step) return;
    to.push({
      settings: now,
      view: engine && current ? engine.getView() : null,
      label: step.label,
    });
    lastMerge = { key: '', at: 0 };
    apply(step.settings, step.view);
    tellHistory();
  };

  const openScene = () => {
    ticket++;
    isWaiting = false;
    stopCard();
    current = null;
    groups = new Map();
    marked = null;
    setStage(null);
    setChosen(null);
    setPointed(null);
    setReading(null);
    setResults([]);
    if (now.scene === null) {
      engine?.run(false);
      return;
    }
    if (engine) build();
  };

  const build = () => {
    if (now.scene === null) return;
    if (!worker) {
      worker = new Worker(new URL('../worker/worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }: MessageEvent<FromWorker>) => listenTo(data);
      worker.onerror = (event) => {
        event.preventDefault();
        setStatus({
          kind: 'failed',
          message: 'The part that moves the molecules didn’t start. Reloading the page may help.',
        });
      };
    }
    setStatus({ kind: 'building' });
    crowdSent = now.crowding;
    watching = null;
    tell({
      type: 'open',
      id: ticket,
      scene: now.scene,
      crowding: now.crowding,
      watch: null,
      shapes: new URL(shapesFile, document.baseURI).href,
    });
  };

  const watch = (molecule: string | null) => {
    if (molecule === watching) return;
    watching = molecule;
    setWatched(molecule);
    setReading(null);
    if (sim) watchOnCard();
    else tell({ type: 'watch', id: ticket, molecule });
  };

  /** Shows one kind, and marks one molecule of it if one was clicked. */
  const choose = (next: Chosen | null) => {
    marked = next;
    setChosen(next);
    engine?.mark(next?.hit ?? null);
    forgetTrace();
  };

  const run = (on: boolean) => {
    isRunning = on;
    setRunning(on);
    owed = 0;
    lastFrame = 0;
    pacing = { wall: 0, time: 0 };
    if (!on) setPace(0);
    engine?.run(on && current !== null);
  };

  // ── The engine ───────────────────────────────────────────────────────────

  const moleculeAt = (hit: Hit | null): string | null =>
    (hit && groups.get(hit.group)?.molecule) ?? null;

  const start = async (element: HTMLElement) => {
    host = element;
    if (engine || status().kind === 'starting') return;
    setStatus({ kind: 'starting' });
    try {
      const made = await createEngine(element, {
        onHover: (hit, x, y) => {
          const molecule = moleculeAt(hit);
          setPointed(molecule === null ? null : { molecule, x, y });
        },
        onClick: (hit) => {
          const molecule = moleculeAt(hit);
          choose(molecule === null ? null : { molecule, hit });
          if (molecule !== null && tour() === null) setTopic('molecule');
        },
        onDoubleClick: (hit) => {
          if (hit) approach(hit);
          else resetView();
        },
        onView: (to) => {
          setView(to);
          saveAddress();
        },
        onFrame: (at) => {
          if (lastFrame > 0) playOn(Math.min(100, at - lastFrame) / 1000);
          if (lastFrame > 0) owed += (Math.min(100, at - lastFrame) / 1000) * nsPerSecond;
          lastFrame = at;
          stepOn();
        },
        onLost: () => {
          engine = null;
          made.dispose();
          setStatus({ kind: 'lost' });
        },
      });
      engine = made;
      made.setView(view());
      build();
    } catch (error) {
      if (!(error instanceof EngineError)) console.error(error);
      setStatus({
        kind: 'failed',
        message: error instanceof Error ? error.message : String(error),
      });
    }
  };

  const approach = (hit: Hit) => {
    const places = groups.get(hit.group)?.places;
    const body = current?.shapes[groups.get(hit.group)?.shape ?? ''];
    if (!engine || !places || !body) return;
    const [x, y, z] = [0, 1, 2].map((k) => places[8 * hit.index + k]!) as [number, number, number];
    engine.setView({ offset: [x, y, z], height: Math.max(12, 4.5 * body.reach) }, 700);
  };

  const resetView = () => engine?.setView(firstView(), 600);

  // ── The address ──────────────────────────────────────────────────────────

  let saving: ReturnType<typeof setTimeout> | undefined;
  let written = '';
  const writeAddress = () => {
    const hash = link();
    if (hash === written) return;
    const base = window.location.pathname + window.location.search;
    // Going from place to place is what Back goes back over.
    const isOther = sceneIn(hash) !== sceneIn(window.location.hash);
    window.history[isOther ? 'pushState' : 'replaceState'](null, '', base + hash);
    written = hash;
  };
  const saveAddress = () => {
    clearTimeout(saving);
    // Another place is written at once, so that Back always works. Turning would write too often.
    if (now.scene !== sceneIn(window.location.hash)) writeAddress();
    else saving = setTimeout(writeAddress, 250);
  };
  const sceneIn = (hash: string) => readLink(hash)?.settings.scene ?? null;
  const link = () => {
    const at = engine && current ? engine.getView() : null;
    return writeLink(now, at && !isSame(at, firstView()) ? at : null);
  };

  /** Goes where the address says. At the start, an address that names no place leads to the first. */
  const followAddress = (isStart = false) => {
    if (isStart && window.location.hash.length <= 2) {
      // In place of the empty address, so that Back leaves the page.
      window.history.replaceState(null, '', `#/${FIRST_PLACE}`);
    }
    const { hash } = window.location;
    if (hash === written && written !== '') return;
    const found = readLink(hash);
    if (hash.length > 2 && !found) {
      setNotice('That link leads to a place that isn’t here. These are the ones there are:');
    }
    written = hash;
    if (!found) {
      if (now.scene !== null) apply({ ...now, scene: null });
      return;
    }
    const isOther = found.settings.scene !== now.scene;
    if (now.scene !== null && isOther) {
      past.push({ settings: now, view: engine?.getView() ?? null, label: 'open another place' });
      tellHistory();
    }
    if (isOther) setTopic('intro');
    apply(found.settings, found.view);
    if (!isOther && found.view) engine?.setView(found.view, 400);
  };

  return {
    settings,
    history,
    status,
    stage,
    view,
    running,
    speed,
    pace,
    time,
    pointed,
    chosen,
    topic,
    setTopic,
    panel,
    setPanel,
    word,
    setWord,
    tour,
    setTour,
    watched,
    watch,
    reading,
    results,
    notice,
    phase,
    pointAt,
    showMoment,
    tagged,
    setTagged: (on: boolean) => {
      setTagged(on);
      remember('tags', on ? 'on' : 'off');
    },
    engine: () => engine,
    /** Whether the jostling is being worked out on the graphics card. */
    onCard: () => sim !== null,
    /** Keeps the jostling on the processor, for comparing the two. */
    useCard: (on: boolean) => {
      wantCard = on;
      if (!on) stopCard();
    },
    /** What is true at this moment, also in the middle of a change. */
    now: () => now,
    change,
    undo: () => go(past, future),
    redo: () => go(future, past),
    choose,
    run,
    isRunning: () => isRunning,
    setSpeed: (value: Speed) => {
      nsPerSecond = Number(value);
      owed = 0;
      pacing = { wall: 0, time: 0 };
      setSpeedSignal(() => value);
    },
    start,
    restart: () => {
      engine?.dispose();
      engine = null;
      setStatus({ kind: 'waiting' });
      if (host) {
        const element = host;
        // The status has to be read as it is after this.
        setTimeout(() => void start(element));
      }
    },
    approach,
    resetView,
    followAddress,
    link,
    open: (scene: string, topicOfIt: Topic = 'intro') => {
      setNotice(null);
      setTopic(topicOfIt);
      if (scene === now.scene) return resetView();
      change(opened(now, scene), 'open another place');
    },
    close: () => {
      setTour(null);
      setNotice(null);
      if (now.scene === null) return;
      change({ scene: null, focus: null, hidden: [] }, 'close this place');
    },
    /** Sets a scene for a tour, without a step for Undo. */
    present: (patch: Partial<Settings> & { scene: string }) => {
      const base = patch.scene === now.scene ? now : opened(now, patch.scene);
      apply({ ...base, focus: null, hidden: [], crowding: 1, ...patch });
    },
    /** A word was clicked. */
    explain: (id: string) => {
      setWord(id);
      setTour(null);
      setTopic('learn');
      setPanel(true);
    },
    pick: (molecule: string) => {
      if (!MOLECULES.has(molecule)) return;
      choose({ molecule, hit: null });
      setTopic('molecule');
      setPanel(true);
    },
  };
}

const isSame = (p: View, q: View): boolean =>
  Math.abs(p.height - q.height) < 0.06 &&
  p.offset.every((x, i) => Math.abs(x - q.offset[i]!) < 0.06) &&
  Math.abs(p.rotation.reduce((sum, x, i) => sum + x * q.rotation[i]!, 0)) > 0.999999;

export const AppContext = createContext<App>();
export const useApp = (): App => useContext(AppContext);
