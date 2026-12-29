import { sub } from './geometry.ts';
import type { P3, Residue } from './pdb.ts';

export interface Bead {
  at: P3;
  radius: number;
  part: number;
  nucleic: boolean;
}

/** Cubic nanometres for each kilodalton: 0.73 mL/g for protein, 0.55 for nucleic acid. */
const SPACE = { protein: 1.212, nucleic: 0.913 };

/** Balls that overlap a little fill a shape better than ones that only touch. */
const FILL = 1.45;

/** Rounds chains off to balls of about `grain` kilodaltons. Each chain gets its own. */
export function roundOff(
  residues: readonly Residue[],
  grain: number,
  partOf: (residue: Residue) => number,
): Bead[] {
  const groups = new Map<string, Residue[]>();
  for (const residue of residues) {
    const key = `${residue.chain}|${partOf(residue)}|${residue.nucleic}`;
    const group = groups.get(key);
    if (group) group.push(residue);
    else groups.set(key, [residue]);
  }
  const beads: Bead[] = [];
  for (const group of groups.values()) {
    const mass = group.reduce((sum, one) => sum + one.mass, 0);
    const count = Math.max(1, Math.round(mass / grain));
    // Start evenly along the chain, then let each ball move to the middle of what is nearest to it.
    let centres = Array.from({ length: count }, (_, i): P3 => [
      ...group[Math.floor(((i + 0.5) * group.length) / count)]!.at,
    ]);
    let owner: number[] = [];
    for (let round = 0; round < 12; round++) {
      owner = group.map(({ at }) => {
        let [nearest, best] = [0, Infinity];
        centres.forEach((centre, i) => {
          const far =
            (centre[0] - at[0]) ** 2 + (centre[1] - at[1]) ** 2 + (centre[2] - at[2]) ** 2;
          if (far < best) [nearest, best] = [i, far];
        });
        return nearest;
      });
      const sums = centres.map(() => [0, 0, 0, 0]);
      group.forEach(({ at, mass: m }, i) => {
        const sum = sums[owner[i]!]!;
        for (let k = 0; k < 3; k++) sum[k]! += at[k]! * m;
        sum[3]! += m;
      });
      centres = centres.map((old, i) => {
        const [x, y, z, m] = sums[i] as [number, number, number, number];
        return m > 0 ? [x / m, y / m, z / m] : old;
      });
    }
    const masses = centres.map(() => 0);
    group.forEach(({ mass: m }, i) => (masses[owner[i]!]! += m));
    centres.forEach((at, i) => {
      if (masses[i] === 0) return;
      const space = group[0]!.nucleic ? SPACE.nucleic : SPACE.protein;
      const volume = masses[i]! * space * FILL;
      beads.push({
        at,
        radius: Math.cbrt((3 * volume) / (4 * Math.PI)),
        part: partOf(group[0]!),
        nucleic: group[0]!.nucleic,
      });
    });
  }
  return beads;
}

/** Leaves out balls that nobody can see, because others cover them on all sides. */
export function withoutBuried(beads: readonly Bead[]): Bead[] {
  const DIRECTIONS = Array.from({ length: 60 }, (_, k): P3 => {
    const z = 1 - (2 * k + 1) / 60;
    const s = Math.sqrt(1 - z * z);
    return [s * Math.cos(k * 2.399963), s * Math.sin(k * 2.399963), z];
  });
  return beads.filter((bead) => {
    const near = beads.filter(
      (other) =>
        other !== bead && Math.hypot(...sub(other.at, bead.at)) < other.radius + bead.radius,
    );
    return DIRECTIONS.some((way) => {
      const p = bead.at.map((x, i) => x + way[i]! * bead.radius * 1.02) as P3;
      return !near.some((other) => Math.hypot(...sub(other.at, p)) < other.radius);
    });
  });
}

/**
 * The radius of the ball that would drift through water as fast, by Kirkwood's formula over the
 * residues, corrected so that it is exact for a solid ball, and with a layer of bound water.
 */
export function driftRadius(residues: readonly Residue[]): number {
  const step = Math.max(1, Math.floor(residues.length / 1500));
  const some = residues.filter((_, i) => i % step === 0);
  let sum = 0;
  let pairs = 0;
  some.forEach((a, i) => {
    for (let j = i + 1; j < some.length; j++) {
      sum += 1 / Math.max(0.1, Math.hypot(...sub(a.at, some[j]!.at)));
      pairs++;
    }
  });
  return (1.2 * pairs) / sum + 0.3;
}
