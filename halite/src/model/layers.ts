import { type Letter, mainPacking, type Vec3 } from '../crystal';
import type { CrystalObject } from './types';

export interface Layers {
  /** Whose atoms lie in layers. */
  readonly element: string;
  /** From the bottom to where it starts over. */
  readonly sequence: string;
  letterAt(fraction: Vec3): Letter;
}

/** The close-packed layers of a structure. A stack has them even where its order is no packing that goes on. */
export function layersOf({ crystal, source }: CrystalObject): Layers | null {
  if (source.kind === 'stack') {
    const { layers } = source.stack;
    const n = layers.length;
    return {
      element: crystal.sites[0]!.element,
      sequence: layers,
      letterAt: ([, , z]) => layers.charAt(((Math.round(z * n) % n) + n) % n) as Letter,
    };
  }
  const packing = mainPacking(crystal);
  return (
    packing && {
      element: packing.element,
      sequence: packing.sequence,
      letterAt: (fraction) => packing.layerAt(fraction).letter,
    }
  );
}
