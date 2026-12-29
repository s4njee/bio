import { createContext, createSignal, useContext } from 'solid-js';
import { familyNamed, familyOf } from '../body/families';
import { type Bundle, loadFibres } from '../body/fibres';
import { type Body, loadBody } from '../body/load';
import { type Answer, loadSpots, type Spots } from '../body/spots';
import { countOf, loadFilm, type Slicer, slicerOf } from '../body/film';
import { loadScan, type Way } from '../body/scan';
import { subjectOf } from '../body/subjects';
import { warmthOf } from '../engine/warmth';
import { isOfVertebra } from '../body/spine';
import type { BodyEngine } from '../engine';
import {
  flipped,
  hasGlass,
  type Look,
  muchOf,
  readLink,
  readView,
  type ScanId,
  type View,
  writeLink,
} from './look';
import { read, remember } from './preferences';

export type Topic = 'intro' | 'part' | 'scan' | 'learn';
const ROOT = './';

export function createApp() {
  // Signals show a change only after the current work, so what is true now is kept beside them.
  let now: Look = subjectOf('torso').start;
  let engine: BodyEngine | null = null;
  /** Puts what is true now into the 3D picture. */
  let show: (() => void) | null = null;
  let body: Body | null = null;
  let scan: Slicer | null = null;
  let isScanAsked = false;
  /** The scan whose shapes are on their way. */
  let coming: ScanId | null = null;
  /** The shapes of all scans that were open once. Their slices would take too much memory. */
  const bodies = new Map<ScanId, Body>();
  const subject = () => subjectOf(now.scan);

  const [look, setLook] = createSignal<Look>(now);
  const [bodySignal, setBody] = createSignal<Body | null>(null);
  const [scanSignal, setScan] = createSignal<Slicer | null>(null);
  const [trouble, setTrouble] = createSignal<string | null>(null);
  const [scanTrouble, setScanTrouble] = createSignal(false);
  const [topic, setTopicSignal] = createSignal<Topic>('intro');
  const [panel, setPanelSignal] = createSignal(read('panel') !== 'off');
  const [tour, setTour] = createSignal<number | null>(null);
  const [word, setWord] = createSignal<string | null>(null);
  const [isShadow, setShadow] = createSignal(false);
  let bundles: readonly Bundle[] | null = null;
  let field: Spots | null = null;
  const [fibres, setFibres] = createSignal<readonly Bundle[] | null>(null);
  const [spots, setSpots] = createSignal<Spots | null>(null);
  const [fibreTrouble, setFibreTrouble] = createSignal(false);
  const [spotTrouble, setSpotTrouble] = createSignal(false);
  /** What was loaded once stays, also while another scan is open. */
  const threads = new Map<ScanId, readonly Bundle[]>();
  const asked = new Set<string>();
  const [isRunning, setRunning] = createSignal(read('lights') !== 'off');
  /** Which moment of the beat is in the picture. */
  const [moment, setMoment] = createSignal(0);
  let atMoment = 0;
  const [isSlow, setSlowSignal] = createSignal(read('pace') !== 'real');
  const [hasLens, setLensSignal] = createSignal(read('lens') !== 'off');
  const [warmth, setWarmthSignal] = createSignal(warmthOf(read('warmth')));

  let timer: ReturnType<typeof setTimeout> | undefined;
  /** Whether the picture was turned by hand. Otherwise a link needs no view: the page finds it. */
  let isTurned = false;

  /**
   * What a link asked to look from, taken the moment the page opened. It has to be kept
   * here: the address is rewritten within a few hundred milliseconds of opening, long
   * before the scan has loaded and the eye can be put anywhere.
   */
  let askedView: View | null = readView(window.location.hash);

  /** Where one looks from, if a link has to say so. */
  const viewNow = () => askedView ?? (isTurned ? (engine?.view() ?? null) : null);

  const writeAddress = () => {
    clearTimeout(timer);
    // Browsers refuse addresses that change too often.
    timer = setTimeout(() => window.history.replaceState(null, '', writeLink(now, viewNow())), 300);
  };

  const loadSlices = () => {
    if (!body || isScanAsked) return;
    isScanAsked = true;
    setScanTrouble(false);
    const { id, folder, kind, brightnessOf, windows } = subject();
    const loading = body.film
      ? loadFilm(ROOT + folder, body)
      : loadScan(
          ROOT + folder,
          kind,
          body.slices,
          brightnessOf,
          windows.some(({ isColour }) => isColour),
        ).then(slicerOf);
    loading.then(
      (one) => {
        if (id !== now.scan) return;
        scan = one;
        setScan(one);
      },
      () => {
        if (id !== now.scan) return;
        isScanAsked = false;
        setScanTrouble(true);
      },
    );
  };

  const loadBundles = () => {
    const { id, folder } = subject();
    if (asked.has(id)) return;
    asked.add(id);
    setFibreTrouble(false);
    loadFibres(ROOT + folder).then(
      (all) => {
        threads.set(id, all);
        if (id !== now.scan) return;
        bundles = all;
        setFibres(all);
        engine?.setFibres(all);
        show?.();
      },
      () => {
        asked.delete(id);
        if (id === now.scan) setFibreTrouble(true);
      },
    );
  };

  const loadField = () => {
    if (asked.has('spots')) return;
    asked.add('spots');
    setSpotTrouble(false);
    loadSpots(ROOT + subject().folder).then(
      (all) => {
        field = all;
        setSpots(all);
        if (!now.spots) return;
        engine?.setSpots(all);
        show?.();
        engine?.faceSpots();
      },
      () => {
        asked.delete('spots');
        setSpotTrouble(true);
      },
    );
  };

  /** A link can ask for a slice that isn’t there. */
  const within = (next: Look): Look => {
    if (!body || !next.cut) return next;
    const last = countOf(body, next.cut) - 1;
    if (next.at[next.cut] <= last) return next;
    return { ...next, at: { ...next.at, [next.cut]: last } };
  };

  const change = (more: Partial<Look>) => {
    const isOther = !!more.scan && more.scan !== now.scan;
    if (isOther) {
      // Where one stood belongs to the scan that was open.
      askedView = null;
      isTurned = false;
      body = bodies.get(more.scan!) ?? null;
      scan = null;
      isScanAsked = false;
      bundles = threads.get(more.scan!) ?? null;
      setFibres(bundles);
      setFibreTrouble(false);
      setScan(null);
      setScanTrouble(false);
      setShadow(false);
    }
    now = within({ ...now, ...more });
    // The spots are a picture of their own.
    if (!more.spots && (more.cut || more.apart || more.hasFibres)) now = { ...now, spots: null };
    if (isOther) {
      setLook(now);
      setBody(body);
      if (!body) app.load();
    }
    setLook(now);
    // At once, because the camera may be sent somewhere right after.
    show?.();
    if (now.cut || now.spots) loadSlices();
    if (now.spots) loadField();
    if (now.hasFibres) loadBundles();
    if (!now.cut) setShadow(false);
    writeAddress();
  };

  const setPanel = (on: boolean) => {
    setPanelSignal(on);
    remember('panel', on ? 'on' : 'off');
  };

  const app = {
    look,
    /** The scan that is open, and all that belongs to it. */
    subject: () => subjectOf(look().scan),
    /** How warm the light is, in kelvin. */
    warmth,
    setWarmth(kelvin: number) {
      setWarmthSignal(kelvin);
      remember('warmth', String(kelvin));
      engine?.setWarmth(kelvin);
    },
    /** Whether what is out of focus is blurred, where there is a lamp. */
    hasLens,
    setLens(on: boolean) {
      setLensSignal(on);
      remember('lens', on ? 'on' : 'off');
      engine?.useLens(on);
    },
    fibres,
    fibreTrouble,
    moment,
    /** The same, also right after a change. */
    momentNow: () => atMoment,
    setMoment(next: number) {
      atMoment = next;
      setMoment(next);
    },
    /** Half as fast as it really beat, so that one can follow it. */
    isSlow,
    setSlow(on: boolean) {
      setSlowSignal(on);
      remember('pace', on ? 'slow' : 'real');
      change({ still: null });
    },
    /** Lets the heart beat, or stops it where it is. */
    beat: (on: boolean) => change({ still: on ? null : atMoment }),
    hasGlass: () => hasGlass(now),
    /** What one is looking at, in a line. */
    seen: () =>
      look().spots
        ? {
            name: 'Where fibres cross',
            text:
              look().spots === 'one'
                ? 'The simple answer: one direction for each spot.'
                : 'The finer answer: every direction that can be told apart.',
          }
        : look().single
          ? {
              name: `Vertebra ${look().single}`,
              text: 'One bone, with its body, its arch and its projections.',
            }
          : look().hasFibres
            ? {
                name: subjectOf(look().scan).fibres!.name ?? 'Nerve fibres',
                text: look().isByBundle
                  ? 'Measured in this one person. Each bundle has its own colour.'
                  : subjectOf(look().scan).fibres!.text,
              }
            : subjectOf(look().scan).steps[look().step]!,
    loadBundles,
    spots,
    spotTrouble,
    loadField,
    /** Goes to the slice where each spot shows its directions, and back from there. */
    showSpots(answer: Answer | null) {
      const isOther = !answer !== !now.spots;
      change(
        answer
          ? {
              spots: answer,
              cut: null,
              apart: 0,
              step: 0,
              hasFibres: false,
              flips: new Set(),
              family: null,
              part: null,
              isAlone: false,
            }
          : { spots: null, hasFibres: subject().start.hasFibres },
      );
      if (!isOther) return;
      if (answer) engine?.faceSpots();
      else engine?.fit();
    },
    /** Whether small lights run along the fibres. */
    isRunning,
    run(on: boolean) {
      setRunning(on);
      remember('lights', on ? 'on' : 'off');
      engine?.run(on);
    },
    showFibres(on: boolean) {
      const isGone = !on && !!familyNamed(now.family)?.isFibre;
      change({
        hasFibres: on,
        flips: withoutFibres(now.flips),
        ...(on && { apart: 0 }),
        ...(isGone && { family: null, part: null, isAlone: false }),
      });
    },
    body: bodySignal,
    scan: scanSignal,
    trouble,
    scanTrouble,
    topic,
    panel,
    tour,
    word,
    isShadow,
    setShadow,
    setTrouble,
    setPanel,
    loadSlices,
    /** What is true now, also right after a change. */
    now: () => now,
    parts: () => ({ body, scan, bundles, field }),
    attach(next: BodyEngine | null, how: (() => void) | null = null) {
      engine = next;
      show = how;
    },
    engine: () => engine,
    change,

    load() {
      setTrouble(null);
      const { id, folder, what } = subject();
      if (coming === id) return;
      coming = id;
      loadBody(ROOT + folder).then(
        (one) => {
          if (coming === id) coming = null;
          bodies.set(id, one);
          if (id !== now.scan) return;
          body = one;
          setBody(one);
          change({});
        },
        () => {
          if (coming === id) coming = null;
          if (id === now.scan)
            setTrouble(`The ${what} didn’t load. Check the connection and try again.`);
        },
      );
    },

    /** Another scan, from its beginning. */
    open(id: ScanId) {
      if (id === now.scan) return;
      setTour(null);
      setTopicSignal('intro');
      setTrouble(null);
      const { start } = subjectOf(id);
      change(id === 'heart' && isCalm() ? { ...start, still: 0 } : start);
    },
    peel(step: number) {
      const to = Math.max(0, Math.min(subject().steps.length - 1, step));
      const family = familyNamed(now.family);
      const isGone = !!family && !family.isFibre && family.layer <= to;
      change({
        step: to,
        // Fibres aren’t peeled.
        flips: new Set([...now.flips].filter((id) => familyNamed(id)?.isFibre)),
        isAlone: false,
        ...(isGone && { family: null, part: null }),
      });
    },
    toggle(ids: readonly string[], on: boolean) {
      if (on && !now.hasFibres && ids.some((id) => familyNamed(id)?.isFibre)) {
        // Only the ones asked for light up.
        const others = subject().families.filter((one) => one.isFibre && !ids.includes(one.id));
        const flips = new Set([...now.flips, ...others.map(({ id }) => id)]);
        change({ hasFibres: true, apart: 0, flips });
        return;
      }
      const isGone = !on && now.family !== null && ids.includes(now.family);
      change({
        flips: flipped(now, ids, on),
        ...(isGone && { family: null, part: null, isAlone: false }),
      });
    },
    /** A part of her, or a whole family of parts. What was peeled off comes back for it. */
    choose(id: string | null, how: { isNear?: boolean; keepsPanel?: boolean } = {}) {
      const named = familyNamed(id);
      const family = named ?? (id ? familyOf(id) : undefined);
      if (!family) {
        change({ family: null, part: null, isAlone: false });
        return;
      }
      if (family.isFibre && !now.hasFibres) app.showFibres(true);
      const isIn = body?.parts.some(
        (one) =>
          now.single &&
          isOfVertebra(one.id, now.single) &&
          (named ? familyOf(one.id) === family : one.id === id),
      );
      change({
        ...(!isIn && { single: null }),
        family: family.id,
        part: named ? null : id,
        flips:
          muchOf({ ...now, isAlone: false }, id!) || !named
            ? now.flips
            : flipped(now, [family.id], true),
      });
      if (!how.keepsPanel) {
        setTour(null);
        setTopicSignal('part');
      }
      if (how.isNear) app.approach();
    },
    approach() {
      if (!now.family && !now.single) return;
      const ids = [...(body?.parts ?? []), ...(bundles ?? [])]
        .map(({ id }) => id)
        .filter((id) => !now.single || isOfVertebra(id, now.single))
        .filter((id) =>
          now.part ? id === now.part : !now.family || familyOf(id)?.id === now.family,
        );
      engine?.approach(new Set(ids));
    },
    /** One vertebra without its neighbours, or all of them again. */
    showSingle(single: string | null) {
      change({
        single,
        family: null,
        part: null,
        isAlone: false,
        ...(single && { cut: null, step: 0, flips: new Set() }),
      });
      if (single) app.approach();
      else engine?.fit();
    },
    setCut(way: Way | null) {
      const isOther = way !== now.cut;
      change({ cut: way, ...(way && { apart: 0 }) });
      if (!isOther) return;
      if (way) engine?.face(way);
      else engine?.fit();
    },
    moveCut(by: number) {
      const { cut } = now;
      if (!cut || !body) return;
      const last = countOf(body, cut) - 1;
      const at = Math.max(0, Math.min(last, now.at[cut] + by));
      change({ at: { ...now.at, [cut]: at } });
    },
    pull(apart: number) {
      change({ apart, ...(apart > 0 && { cut: null, hasFibres: false }) });
      if (apart > 0 && familyNamed(now.family)?.isFibre) change({ family: null, part: null });
    },
    reset() {
      setTour(null);
      setTopicSignal('intro');
      change(subject().start);
      engine?.fit();
    },
    setTopic(next: Topic) {
      setTopicSignal(next);
      if (next !== 'learn') setWord(null);
    },
    link: () => writeLink(now, viewNow()),
    /** The picture was turned by hand, or put back. */
    noteTurned(on: boolean) {
      isTurned = on;
      writeAddress();
    },
    /** The view a link asked for, to be set once the scan is up. It is given out once. */
    takeAskedView(): View | null {
      const asked = askedView;
      askedView = null;
      return asked;
    },
    followAddress() {
      const link = readLink(window.location.hash);
      const next =
        link.scan === 'heart' && link.still === null && isCalm() ? { ...link, still: 0 } : link;
      const asked = readView(window.location.hash);
      const isSame = next.scan === now.scan && !!body;
      if (writeLink(next) !== writeLink(now)) {
        change(next);
        if (next.spots) engine?.faceSpots();
      }
      if (isSame && asked) engine?.setView(asked);
      // Another scan takes it once it is up.
      else askedView = asked;
      if (next.family) setTopicSignal('part');
      else if (next.cut) setTopicSignal('scan');
    },
    /** Shows what a word means. An empty one opens the list. */
    explain(id: string) {
      setTour(null);
      setPanel(true);
      setTopicSignal('learn');
      setWord(null);
      queueMicrotask(() => setWord(id || null));
    },
    startTour(at = 0) {
      const { tour: steps, start } = subject();
      const step = steps[at];
      if (!step) return;
      setTour(at);
      setPanel(true);
      setTopicSignal('learn');
      change({ ...start, ...step.look });
      if (step.look.spots) engine?.faceSpots();
      else if (step.near || now.single) app.approach();
      else if (now.cut) engine?.face(now.cut);
      else engine?.fit();
    },
    leaveTour() {
      setTour(null);
      setTopicSignal('intro');
    },
  };
  return app;
}

/** Some people get ill from things that move, and say so in their system. */
const isCalm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const withoutFibres = (flips: ReadonlySet<string>): ReadonlySet<string> =>
  new Set([...flips].filter((id) => !familyNamed(id)?.isFibre));

export type App = ReturnType<typeof createApp>;
export const AppContext = createContext<App>();
export const useApp = (): App => useContext(AppContext);
