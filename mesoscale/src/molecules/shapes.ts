/** The shape of a molecule, rounded off to balls. */
export interface Shape {
  /** x, y, z and radius of each ball, in nanometres. */
  readonly beads: Float32Array;
  /** Which part of the molecule each ball belongs to, from 0 to 7. Nucleic acid has 8 more. */
  readonly parts: Uint8Array;
  /** From the origin to the farthest place. */
  readonly reach: number;
}

/** A shape from an entry of the Protein Data Bank. */
export interface Structure extends Shape {
  readonly entry: string;
  /** Of what the entry holds, in kilodaltons. */
  readonly mass: number;
  /** Radius of a ball that takes up as much room, at 1 mL for each gram. */
  readonly bump: number;
  /** Radius of a ball that drifts through water as fast. */
  readonly drift: number;
  readonly marks: Readonly<Record<string, number | readonly number[]>>;
}

export type Structures = Readonly<Record<string, Structure>>;

type Written = Record<
  string,
  Omit<Structure, 'beads' | 'parts'> & { readonly beads: string; readonly count: number }
>;

/** Reads what scripts/make-shapes.ts wrote. */
export function readShapes(text: string): Structures {
  const written = JSON.parse(text) as Written;
  return Object.fromEntries(
    Object.entries(written).map(([id, { beads: packed, count, ...rest }]) => {
      const bytes = Uint8Array.from(atob(packed), (c) => c.charCodeAt(0));
      const numbers = new Int16Array(bytes.buffer);
      const beads = new Float32Array(4 * count);
      const parts = new Uint8Array(count);
      for (let i = 0; i < count; i++) {
        for (let k = 0; k < 4; k++) beads[4 * i + k] = numbers[5 * i + k]! / 100;
        const part = numbers[5 * i + 4]!;
        parts[i] = (part & 7) + (part & 128 ? 8 : 0);
      }
      return [id, { ...rest, beads, parts }];
    }),
  );
}

/** A shape from balls that a scene makes itself. */
export function shapeOf(
  beads: readonly (readonly [number, number, number, number, number?])[],
): Shape {
  const all = new Float32Array(4 * beads.length);
  const parts = new Uint8Array(beads.length);
  let reach = 0;
  beads.forEach(([x, y, z, r, part = 0], i) => {
    all.set([x, y, z, r], 4 * i);
    parts[i] = part;
    reach = Math.max(reach, Math.hypot(x, y, z) + r);
  });
  return { beads: all, parts, reach };
}

export const VOLUME = (radius: number): number => (4 / 3) * Math.PI * radius ** 3;
