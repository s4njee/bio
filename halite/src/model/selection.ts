import { distance, ELEMENTS, mainPacking, type Vec3 } from '../crystal';
import { closest } from '../util/closest';
import { type Place, placeFromKey } from './atoms';
import type { CrystalObject } from './types';

/** What is wrong with a selection, in words for whoever wrote it. */
export class SelectionError extends Error {}

type Test = (place: Place) => boolean;

/**
 * Selections in words. `Ti`, `site O1`, `atom 3@0:0:0`, `layer 2`, `all`, `selected` or a name that
 * was given. `O near Ti 2.2` are the oxygens within 2.2 Å of a titanium. A comma means “and also”,
 * and `not` what is left.
 */
export function select(
  text: string,
  object: CrystalObject,
  places: readonly Place[],
  names: Readonly<Record<string, string>> = {},
  depth = 0,
): Set<string> {
  const found = new Set<string>();
  for (const part of text.split(/,|\s+or\s+/i)) {
    if (!part.trim()) continue;
    const test = readPart(part.trim(), object, places, names, depth);
    for (const place of places) if (test(place)) found.add(place.key);
  }
  return found;
}

function readPart(
  text: string,
  object: CrystalObject,
  places: readonly Place[],
  names: Readonly<Record<string, string>>,
  depth: number,
): Test {
  if (depth > 8) throw new SelectionError('These names stand for each other without an end.');
  const not = /^not\s+(.+)$/i.exec(text);
  if (not) {
    const inner = readPart(not[1]!, object, places, names, depth);
    return (place) => !inner(place);
  }
  const near = /^(.+?)\s+(?:near|within)\s+(.+?)(?:\s+(\d*\.?\d+))?\s*(?:Å|A)?$/i.exec(text);
  if (near) {
    const inner = readPart(near[1]!, object, places, names, depth);
    const around = readPart(near[2]!, object, places, names, depth);
    const limit = Number(near[3] ?? 3);
    const centres = places.filter(around).map(({ position }) => position);
    const isNear = (p: Vec3) =>
      centres.some((q) => {
        const d = distance(p, q);
        return d <= limit && d > 0.05;
      });
    return (place) => inner(place) && isNear(place.position);
  }

  const word = text.toLowerCase();
  if (word === 'all' || word === 'everything') return () => true;
  if (word === 'none') return () => false;
  if (word === 'selected') {
    const { selection } = object.view;
    if (!selection) return () => false;
    const keys = select(selection, object, places, names, depth + 1);
    return ({ key }) => keys.has(key);
  }
  if (word === 'cations' || word === 'anions') {
    const sign = word === 'cations' ? 1 : -1;
    return ({ atom }) => (atom.site.charge ?? 0) * sign > 0;
  }
  const atom = /^(?:atom\s+)?(\d+@-?\d+:-?\d+:-?\d+)$/i.exec(text);
  if (atom) {
    if (!placeFromKey(object.crystal, atom[1]!)) {
      throw new SelectionError(`There is no atom ${atom[1]}.`);
    }
    return ({ key }) => key === atom[1];
  }
  const layer = /^layer\s+(\d+|[abc])$/i.exec(text);
  if (layer) {
    const packing = mainPacking(object.crystal);
    if (!packing) throw new SelectionError('This structure has no close-packed layers.');
    const wanted = layer[1]!.toUpperCase();
    return ({ atom: { site }, fraction }) => {
      if (site.element !== packing.element) return false;
      const at = packing.layerAt(fraction);
      return /\d/.test(wanted) ? at.index === Number(wanted) - 1 : at.letter === wanted;
    };
  }

  const plain = text.replace(/^(site|element)\s+/i, '');
  const { sites } = object.crystal;
  const isSite = /^site\s/i.test(text);
  const element = [...ELEMENTS.values()].find(
    ({ symbol, name }) =>
      symbol === plain || name.toLowerCase() === plain.toLowerCase().replace(/s$/, ''),
  );
  if (element && !isSite && sites.some((site) => hasElement(site.occupants, element.symbol))) {
    return ({ atom: one }) => hasElement(one.site.occupants, element.symbol);
  }
  const site = sites.find(({ label }) => label.toLowerCase() === plain.toLowerCase());
  if (site) return ({ atom: one }) => one.site === site;
  const named = Object.keys(names).find((name) => name.toLowerCase() === word);
  if (named) {
    const keys = select(names[named]!, object, places, names, depth + 1);
    return ({ key }) => keys.has(key);
  }
  if (element)
    throw new SelectionError(`There is no ${element.name.toLowerCase()} in this structure.`);

  const known = [
    ...new Set(sites.flatMap((one) => [one.label, one.element])),
    ...Object.keys(names),
  ];
  const guess = closest(plain, known);
  throw new SelectionError(
    `Halite can’t find “${text}”.${guess ? ` Did you mean “${guess}”?` : ''} This structure has ${known.slice(0, 8).join(', ')}.`,
  );
}

const hasElement = (occupants: readonly { readonly element: string }[], symbol: string) =>
  occupants.some(({ element }) => element === symbol);
