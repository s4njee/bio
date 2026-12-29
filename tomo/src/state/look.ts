import { type Family, familyNamed, familyOf } from '../body/families.ts';
import type { Answer } from '../body/spots.ts';
import type { Way, WindowId } from '../body/scan.ts';
import { isOfVertebra } from '../body/spine.ts';
import { subjectOf } from '../body/subjects.ts';

export type ScanId =
  'torso' | 'brain' | 'heart' | 'fibres' | 'spine' | 'roots' | 'airways' | 'arteries';

/** All that can be set, and all that a link keeps. */
export interface Look {
  readonly scan: ScanId;
  /** How far she is peeled, from 0 on. */
  readonly step: number;
  /** Families that are the other way round than the step says. */
  readonly flips: ReadonlySet<string>;
  /** The family that was picked, and maybe one part of it. */
  readonly family: string | null;
  readonly part: string | null;
  readonly isAlone: boolean;
  /** The one vertebra that is left, without its neighbours. */
  readonly single: string | null;
  /** Whether nerve fibres light up, in a brain of glass. */
  readonly hasFibres: boolean;
  /** Whether each bundle has a colour of its own, where the colour could also tell the direction. */
  readonly isByBundle: boolean;
  /** Which answer the spots of one slice show, when one looks at them. */
  readonly spots: Answer | null;
  /** The moment of the beat at which the heart stands still. Else it beats. */
  readonly still: number | null;
  readonly apart: number;
  readonly cut: Way | null;
  /** Which slice, counted from her feet, from her back and from her right. */
  readonly at: Readonly<Record<Way, number>>;
  readonly window: WindowId;
  readonly isTinted: boolean;
}

const GHOST = 0.07;
const GLASS = 0.5;

export const isShown = (look: Look, family: Family): boolean =>
  isThere(look, family) !== look.flips.has(family.id);

/** Without what was shown or hidden one by one. */
const isThere = (look: Look, family: Family): boolean =>
  family.isFibre ? look.hasFibres : family.layer > look.step;

export const isMarked = (look: Look, part: string): boolean =>
  look.part ? look.part === part : !!look.family && familyOf(part)?.id === look.family;

/** 1 for what is there, 0 for what isn’t, and little for what only hints at the rest. */
export function muchOf(look: Look, part: string): number {
  const family = familyOf(part);
  if (!family || (look.single && !isOfVertebra(part, look.single))) return 0;
  if (look.hasFibres) {
    const isPicked = family.id === look.family && (!look.part || look.part === part);
    if (isPicked && !family.isFibre) return isShown(look, family) ? 1 : 0;
    if (family.isFibre) return isShown(look, family) && (!look.isAlone || isPicked) ? 1 : 0;
    // The fibres are the white matter, so they take its place.
    if (family.group === 'wiring' || family.id === 'tree') return 0;
    return isShown(look, family) ? GLASS : 0;
  }
  if (look.isAlone && look.family) {
    if (family.id === look.family) return 1;
    return isShown(look, family) ? GHOST : 0;
  }
  if (!isShown(look, family)) return 0;
  return isGlassAt(look, family) ? GLASS : 1;
}

/** The wall of the heart can be seen through at one step, before it goes. */
const isGlassAt = (look: Look, { glassAt }: Family): boolean =>
  glassAt !== undefined && look.step >= glassAt;

/** Whether anything has turned to glass. */
export const hasGlass = (look: Look): boolean =>
  look.hasFibres ||
  (!look.single &&
    !(look.isAlone && look.family) &&
    subjectOf(look.scan).families.some((one) => isGlassAt(look, one) && isShown(look, one)));

/** The set with one of them put in or taken out. */
export function flipped(look: Look, ids: readonly string[], on: boolean): ReadonlySet<string> {
  const flips = new Set(look.flips);
  for (const id of ids) {
    const family = familyNamed(id);
    if (!family) continue;
    if (isThere(look, family) === on) flips.delete(id);
    else flips.add(id);
  }
  return flips;
}

/**
 * Where one stands to look, and which way one faces.
 *
 * It is kept apart from `Look` on purpose. `Look` is compared whole, and changes only when
 * something is chosen; this changes on every frame of a turn, and nothing should be redrawn
 * because of it.
 *
 * `turn` and `tip` are in degrees: `turn` around her, `tip` above or below. `far` is how far
 * away the eye is, and `at` is the point it looks at.
 */
export interface View {
  readonly turn: number;
  readonly tip: number;
  readonly far: number;
  readonly at: readonly [number, number, number];
}

/** Numbers short enough to read in a link, and still fine enough to land in the same place. */
const round = (x: number, places: number) => {
  const step = 10 ** places;
  return String(Math.round(x * step) / step);
};

/** Commas come back from a link as %2C, so the parts are kept apart by an underscore. */
const JOIN = '_';

const writeView = (view: View): string =>
  [round(view.turn, 1), round(view.tip, 1), round(view.far, 2)].join(JOIN);

const writeAt = (at: View['at']): string => at.map((x) => round(x, 2)).join(JOIN);

const numbers = (text: string | null, many: number): number[] | null => {
  if (!text) return null;
  const parts = text.split(JOIN).map(Number);
  return parts.length === many && parts.every(Number.isFinite) ? parts : null;
};

const turnOf = (x: number) => ((((x + 180) % 360) + 360) % 360) - 180;

/** The view a link carries, if it carries one that can be used. */
export function readView(hash: string): View | null {
  const query = new URLSearchParams(hash.split('?')[1] ?? '');
  const view = numbers(query.get('view'), 3);
  if (!view) return null;
  const [turn, tip, far] = view as [number, number, number];
  const at = numbers(query.get('at'), 3) ?? [0, 0, 0];
  return {
    turn: turnOf(turn),
    // The controls themselves never go over the top, so a link cannot send them there.
    tip: Math.max(-89, Math.min(89, tip)),
    far: Math.max(2.5, Math.min(70, far)),
    at: [at[0]!, at[1]!, at[2]!],
  };
}

export function writeLink(look: Look, view?: View | null): string {
  const { start } = subjectOf(look.scan);
  const query = new URLSearchParams();
  // The torso was here first, and its links go without a name.
  if (look.scan !== 'torso') query.set('scan', look.scan);
  if (look.step) query.set('peel', String(look.step));
  if (look.flips.size) query.set('flip', [...look.flips].sort().join('.'));
  if (look.part) query.set('part', look.part);
  else if (look.family) query.set('part', look.family);
  if (look.isAlone && look.family) query.set('alone', 'on');
  if (look.single) query.set('bone', look.single);
  if (look.hasFibres !== start.hasFibres && !look.spots)
    query.set('fibres', look.hasFibres ? 'on' : 'off');
  if (look.isByBundle) query.set('by', 'bundle');
  if (look.spots) query.set('spots', look.spots);
  if (look.still !== null) query.set('still', String(look.still));
  if (look.apart) query.set('apart', String(Math.round(look.apart * 100)));
  if (look.cut) query.set('cut', `${look.cut}-${look.at[look.cut]}`);
  if (look.window !== start.window) query.set('light', look.window);
  if (look.isTinted) query.set('colours', 'on');
  if (view) {
    query.set('view', writeView(view));
    // Nearly always the middle of her, so it is only worth saying when it is not.
    if (view.at.some((x) => Math.abs(x) >= 0.005)) query.set('at', writeAt(view.at));
  }
  const text = query.toString();
  // URLSearchParams escapes the underscore's neighbours, never the underscore itself.
  return text ? `#/?${text}` : '#/';
}

const whole = (text: string | null | undefined, most: number) => {
  const n = Number(text);
  return text && Number.isFinite(n) ? Math.max(0, Math.min(most, Math.round(n))) : null;
};

const SCANS: readonly ScanId[] = [
  'torso',
  'brain',
  'heart',
  'fibres',
  'spine',
  'roots',
  'airways',
  'arteries',
];

/** Takes what can be used, and leaves the rest as it is at the start. */
export function readLink(hash: string): Look {
  const query = new URLSearchParams(hash.split('?')[1] ?? '');
  const { start, families, steps, windows, fibres, spotsAt, singles } = subjectOf(
    SCANS.find((id) => id === query.get('scan')) ?? 'torso',
  );
  const wanted = query.get('part');
  const named = families.find(({ id }) => id === wanted);
  const other = wanted ? familyOf(wanted) : undefined;
  const family = named ?? (other && families.includes(other) ? other : undefined);
  const [way, at] = (query.get('cut') ?? '').split('-');
  const cut = way === 'top' || way === 'front' || way === 'side' ? way : null;
  const answer = query.get('spots');
  const spots = spotsAt && !cut && (answer === 'one' || answer === 'all') ? answer : null;
  const asked = query.get('fibres');
  const hasFibres = !!fibres && !spots && (asked === 'on' || (asked !== 'off' && start.hasFibres));
  const known = new Set(families.map(({ id }) => id));
  return {
    scan: start.scan,
    step: whole(query.get('peel'), steps.length - 1) ?? 0,
    flips: new Set((query.get('flip') ?? '').split('.').filter((id) => known.has(id))),
    family: family?.id ?? null,
    part: family && !named ? wanted : null,
    isAlone: !!family && query.get('alone') === 'on',
    single: singles?.find((one) => one === query.get('bone')) ?? null,
    hasFibres,
    isByBundle: !!fibres?.isOwn && query.get('by') === 'bundle',
    spots,
    still: start.scan === 'heart' ? whole(query.get('still'), 19) : null,
    apart: hasFibres || spots ? 0 : (whole(query.get('apart'), 100) ?? 0) / 100,
    cut,
    at: cut ? { ...start.at, [cut]: whole(at, 999) ?? start.at[cut] } : start.at,
    window: windows.find(({ value }) => value === query.get('light'))?.value ?? start.window,
    isTinted: query.get('colours') === 'on',
  };
}
