import { elementColor, HOLES, LAYER_COLORS, SPOTS } from '../ui/theme/element-colors';
import { capital } from '../util/text';
import { neighboursOf } from './atoms';
import { elementName } from './describe';
import { layersOf } from './layers';
import { colorizer as colorsOf } from './scene';
import type { CrystalObject } from './types';

export interface LegendEntry {
  /** The element or site that the entry is about, for changing its colour. */
  readonly key: string | null;
  readonly name: string;
  readonly color: number;
}

/** What the colours of a structure mean, once each. */
export function legendOf(object: CrystalObject): LegendEntry[] {
  const { crystal, view } = object;
  if (view.reciprocal)
    return [
      { key: null, name: 'A set of planes', color: SPOTS.some },
      { key: null, name: 'Planes that cancel', color: SPOTS.none },
      ...(view.reciprocal.sphere
        ? [{ key: null, name: 'On the sphere: a beam', color: SPOTS.lit }]
        : []),
    ];
  const colorOf = colorsOf(object);
  const entries = new Map<string, LegendEntry>();
  const hidden = new Set(view.hidden);
  const packing = view.scheme === 'layer' ? layersOf(object) : null;
  if (packing) {
    for (const letter of [...new Set(packing.sequence)].sort()) {
      entries.set(letter, {
        key: null,
        name: `Layer ${letter}`,
        color: LAYER_COLORS[letter as 'A'],
      });
    }
  }
  for (const atom of crystal.atoms) {
    const { site } = atom;
    if (hidden.has(site.element) || hidden.has(site.label) || packing?.element === site.element)
      continue;
    const color = colorOf(atom, atom.position);
    const name = {
      element: capital(elementName(site.element)),
      site: `${capital(elementName(site.element))} (${site.label})`,
      charge: site.charge
        ? `Charge ${site.charge > 0 ? '+' : '−'}${Math.abs(Math.round(site.charge * 100) / 100)}`
        : 'No charge',
      neighbours: '',
      layer: capital(elementName(site.element)),
    }[view.scheme];
    const key = view.scheme === 'neighbours' ? String(color) : name;
    if (!entries.has(key))
      entries.set(key, { key: site.element, name: name || neighbours(object, atom), color });
  }
  const { defects } = view;
  for (const element of new Set([
    ...Object.values(defects.swapped),
    ...defects.added.map((one) => one.element),
  ])) {
    const name = capital(elementName(element));
    if (!hidden.has(element) && !entries.has(name))
      entries.set(name, {
        key: element,
        name,
        color: view.colors[element] ?? elementColor(element),
      });
  }
  if (defects.missing.length > 0)
    entries.set('gap', { key: null, name: 'Missing atom', color: 0x5a5e69 });
  for (const kind of view.holes) {
    entries.set(kind, { key: null, name: `${capital(kind)} hole`, color: HOLES[kind] });
  }
  return [...entries.values()];
}

function neighbours(
  object: CrystalObject,
  atom: CrystalObject['crystal']['atoms'][number],
): string {
  const n = neighboursOf(object, atom).length;
  return `${n} neighbour${n === 1 ? '' : 's'}`;
}
