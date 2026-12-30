import type { Atom, Crystal } from './crystal';
import { type Neighbour, within } from './neighbours';

/**
 * The length of a bond of strength one, in ångströms, for a positive ion of some charge (9: of any
 * charge) and a negative one. From I. D. Brown and D. Altermatt, Acta Cryst. B41, 244 (1985), and
 * N. E. Brese and M. O'Keeffe, Acta Cryst. B47, 192 (1991).
 *
 * The values for Al–O and Cu⁺–O are Brown's own, from the same table.
 *
 * Taken from the accumulated table of bond valence parameters, whose copyright is owned by
 * I. David Brown, Brockhouse Institute for Materials Research, McMaster University, Hamilton,
 * Ontario, Canada. It may be used and distributed without fee for non-profit purposes if this
 * notice is kept. Changes: only a part of the rows, one value for each pair.
 */
const TABLE = `Ag 1 O=1.842 F=1.80 Cl=2.09 S=2.119
Ag 9 Br=2.22 I=2.38 Se=2.26 N=1.85 P=2.22 As=2.30
Al 3 O=1.620 F=1.545 Cl=2.032 Br=2.20 I=2.41 S=2.13 Se=2.27 N=1.79 P=2.24 As=2.30
As 3 O=1.789 F=1.70 Cl=2.16 S=2.272
As 5 O=1.767 F=1.620 Cl=2.14
Au 3 O=1.833 F=1.81 Cl=2.17
Au 9 Br=2.12 I=2.34 S=2.03 Se=2.18 N=1.72 P=2.14 As=2.22
B 3 O=1.371 F=1.281 Cl=1.74 Br=1.88 I=2.10 S=1.82 Se=1.95 N=1.47 P=1.88 As=1.97
Ba 2 O=2.285 F=2.188 Cl=2.69 Br=2.88 I=3.13 S=2.769 Se=2.88 N=2.47 P=2.88 As=2.96
Be 2 O=1.381 F=1.281 Cl=1.76 Br=1.90 I=2.10 S=1.83 Se=1.97 N=1.50 P=1.95 As=2.00
Bi 3 O=2.094 F=1.99 Cl=2.48 S=2.570
Bi 5 O=2.06 F=1.97 Cl=2.44
Bi 9 Br=2.62 I=2.84 S=2.55 Se=2.72 N=2.24 P=2.63 As=2.72
Br 7 O=1.81 F=1.72 Cl=2.19
C 4 O=1.390 F=1.32 Cl=1.76 N=1.442
C 9 Br=1.90 I=2.12 S=1.82 Se=1.97 N=1.47 P=1.89 As=1.99
Ca 2 O=1.967 F=1.842 Cl=2.37 Br=2.49 I=2.72 S=2.45 Se=2.56 N=2.14 P=2.55 As=2.62
Cd 2 O=1.904 F=1.811 Cl=2.212 Br=2.35 I=2.57 S=2.304 Se=2.40 N=1.96 P=2.34 As=2.43
Ce 3 O=2.151 F=2.036 Cl=2.52
Ce 4 O=2.028 F=1.995
Ce 9 Cl=2.41 Br=2.69 I=2.92 S=2.62 Se=2.74 N=2.34 P=2.70 As=2.78
Co 2 O=1.692 F=1.64 Cl=2.033
Co 3 O=1.70 F=1.62 Cl=2.05
Co 9 Br=2.18 S=2.06 Se=2.24 N=1.84 P=2.21 As=2.28
Cr 2 O=1.73 F=1.67 Cl=2.09
Cr 3 O=1.724 F=1.657 Cl=2.08
Cr 6 O=1.794 F=1.74 Cl=2.12
Cr 9 Br=2.26 I=2.45 S=2.18 Se=2.29 N=1.85 P=2.27 As=2.34
Cs 1 O=2.417 F=2.33 Cl=2.791 Br=2.95 I=3.18 S=2.89 Se=2.98 N=2.53 P=2.93 As=3.04
Cu 1 O=1.610 F=1.6 I=2.108 S=1.898
Cu 2 O=1.679 F=1.594 Cl=2.00 Br=1.99 I=2.16 S=2.054 Se=2.02 N=1.61 P=1.97 As=2.08
Fe 2 O=1.734 F=1.65 Cl=2.06 Br=2.26 I=2.47 S=2.16 Se=2.28 N=1.86 P=2.27
Fe 3 O=1.759 F=1.679 Cl=2.09 Br=2.26 I=2.47 S=2.149 Se=2.28 N=1.86 P=2.27
Fe 9 Br=2.26 I=2.47 S=2.16 Se=2.28 N=1.86 P=2.27 As=2.35
Ga 3 O=1.730 F=1.62 Cl=2.07 S=2.163
Ga 9 Br=2.24 I=2.45 S=2.17 Se=2.30 N=1.84 P=2.26 As=2.34
Ge 4 O=1.748 F=1.66 Cl=2.14 S=2.217
Ge 9 Br=2.30 I=2.50 S=2.23 Se=2.35 N=1.88 P=2.32 As=2.43
Hf 4 O=1.923 F=1.85 Cl=2.30
Hf 9 Br=2.47 I=2.68 S=2.39 Se=2.52 N=2.09 P=2.48 As=2.56
Hg 1 O=1.90 F=1.81 Cl=2.28
Hg 2 O=1.972 F=1.90 Cl=2.25 S=2.308
Hg 9 Br=2.40 I=2.59 S=2.32 Se=2.47 N=2.02 P=2.42 As=2.50
I 3 F=1.90
I 5 O=2.003 F=1.90 Cl=2.38
I 7 O=1.93 F=1.83 Cl=2.31
In 3 O=1.902 F=1.792 Cl=2.28 S=2.370
In 9 Br=2.41 I=2.63 S=2.36 Se=2.47 N=2.03 P=2.43 As=2.51
K 1 O=2.132 F=1.992 Cl=2.519 Br=2.66 I=2.88 S=2.59 Se=2.72 N=2.26 P=2.64 As=2.83
La 3 O=2.172 Cl=2.545 Br=2.72 I=2.93 S=2.643 Se=2.74 N=2.34 P=2.73 As=2.80
Li 1 O=1.466 F=1.360 Cl=1.91 Br=2.02 I=2.22 S=1.94 Se=2.09 N=1.61
Mg 2 O=1.693 F=1.578 Cl=2.08 Br=2.28 I=2.46 S=2.18 Se=2.32 N=1.85 P=2.29 As=2.38
Mn 2 O=1.790 F=1.698 Cl=2.133
Mn 3 O=1.760 F=1.66 Cl=2.14
Mn 4 O=1.753 F=1.71 Cl=2.13
Mn 7 O=1.79 F=1.72 Cl=2.17
Mn 9 Br=2.26 I=2.49 S=2.20 Se=2.32 N=1.87 P=2.24 As=2.36
Mo 6 O=1.907 F=1.81 Cl=2.28
Mo 9 Br=2.43 I=2.64 S=2.35 Se=2.49 N=2.04 P=2.44 As=2.52
Na 1 O=1.803 F=1.677 Cl=2.15 Br=2.33 I=2.56 S=2.300 Se=2.41 N=1.93 P=2.36 As=2.53
Nb 5 O=1.911 F=1.87 Cl=2.27
Nb 9 Br=2.45 I=2.68 S=2.37 Se=2.51 N=2.06 P=2.46 As=2.54
Ni 2 O=1.654 F=1.596 Cl=2.02
Ni 9 Br=2.16 I=2.34 S=2.04 Se=2.14 N=1.75 P=2.17 As=2.24
P 5 O=1.617 S=2.145 N=1.704
P 9 Br=2.15 I=2.40 S=2.11 Se=2.26 N=1.73 P=2.19 As=2.25
Pb 2 O=2.112 F=2.03 Cl=2.53 S=2.541
Pb 4 O=2.042 F=1.94 Cl=2.43
Pb 9 Br=2.64 I=2.78 S=2.55 Se=2.67 N=2.22 P=2.64 As=2.72
Pd 2 O=1.792 F=1.74 Cl=2.05
Pd 9 Br=2.19 I=2.38 S=2.10 Se=2.22 N=1.81 P=2.22 As=2.30
Pt 2 O=1.768 F=1.68 Cl=2.05
Pt 4 O=1.879 F=1.759 Cl=2.17
Pt 9 Br=2.18 I=2.37 S=2.08 Se=2.19 N=1.77 P=2.19 As=2.26
Rb 1 O=2.263 F=2.16 Cl=2.652 Br=2.78 I=3.01 S=2.70 Se=2.81 N=2.37 P=2.76 As=2.87
Re 7 F=1.86 Cl=2.23
Re 9 Br=2.45 I=2.61 S=2.37 Se=2.50 N=2.06 P=2.46 As=2.54
Rh 3 O=1.793 F=1.71 Cl=2.17
Rh 9 Br=2.25 I=2.48 S=2.15 Se=2.33 N=1.88 P=2.29 As=2.37
Ru 4 O=1.834 F=1.74 Cl=2.21
Ru 9 Br=2.26 I=2.48 S=2.16 Se=2.33 N=1.88 P=2.29 As=2.36
S 2 N=1.597
S 4 O=1.644 F=1.60 Cl=2.02 N=1.762
S 6 O=1.624 F=1.56 Cl=2.03
S 9 Br=2.17 I=2.36 S=2.07 Se=2.21 N=1.74 P=2.15 As=2.25
Sb 3 F=1.883 Cl=2.35 S=2.474
Sb 5 O=1.942 F=1.797 Cl=2.30
Sb 9 Br=2.50 I=2.72 S=2.45 Se=2.57 N=2.12 P=2.52 As=2.60
Sc 3 O=1.849 F=1.76 Cl=2.23 Br=2.38 I=2.59 S=2.321 Se=2.44 N=1.98 P=2.40 As=2.48
Se 4 O=1.811 F=1.73 Cl=2.22
Se 6 O=1.788 F=1.69 Cl=2.16
Se 9 Br=2.33 I=2.54 S=2.25 Se=2.36 P=2.34 As=2.42
Si 4 O=1.624 F=1.58 Cl=2.03 Br=2.20 I=2.41 S=2.126 Se=2.26 N=1.724 P=2.23 As=2.31
Sn 2 O=1.984 F=1.925 Cl=2.36
Sn 4 O=1.905 F=1.843 Cl=2.276 S=2.399
Sn 9 Br=2.55 I=2.76 S=2.45 Se=2.59 N=2.14 P=2.45 As=2.62
Sr 2 O=2.118 F=2.019 Cl=2.51 Br=2.68 I=2.88 S=2.59 Se=2.72 N=2.23 P=2.67 As=2.76
Ta 5 O=1.920 F=1.88 Cl=2.30
Ta 9 Br=2.45 I=2.66 S=2.39 Se=2.51 N=2.01 P=2.47 As=2.55
Te 4 O=1.977 F=1.87 Cl=2.37
Te 6 O=1.917 F=1.82 Cl=2.30
Te 9 Br=2.53 I=2.76 S=2.45 Se=2.53 N=2.12 P=2.52 As=2.60
Th 4 O=2.167 F=2.068 Cl=2.55 Br=2.71 I=2.93 S=2.64 Se=2.76 N=2.34 P=2.73 As=2.80
Ti 3 O=1.791 F=1.723 Cl=2.17
Ti 4 O=1.815 F=1.76 Cl=2.19
Ti 9 Br=2.32 I=2.54 S=2.24 Se=2.38 N=1.93 P=2.36 As=2.42
Tl 1 O=2.124 F=2.15 Cl=2.56 I=2.822 S=2.545
Tl 3 O=2.003 F=1.88 Cl=2.32
Tl 9 Br=2.70 I=2.91 S=2.63 Se=2.70 N=2.29 P=2.71 As=2.79
U 4 O=2.112 F=2.038
U 5 O=2.075 F=1.966 Cl=2.46
U 6 O=2.075
U 9 Br=2.63 I=2.84 S=2.56 Se=2.70 N=2.24 P=2.64 As=2.72
V 3 O=1.743 F=1.702 Cl=2.19
V 4 O=1.784 F=1.70 Cl=2.16
V 5 O=1.803 Cl=2.16
V 9 Br=2.30 I=2.51 S=2.23 Se=2.33 N=1.86 P=2.31 As=2.39
W 6 O=1.917 F=1.83 Cl=2.27
W 9 Br=2.45 I=2.66 S=2.39 Se=2.51 N=2.06 P=2.46 As=2.54
Y 3 O=2.019 F=1.904 Cl=2.40 Br=2.55 I=2.77 S=2.48 Se=2.61 N=2.17 P=2.57 As=2.64
Zn 2 O=1.704 F=1.62 Cl=2.01 Br=2.15 I=2.36 S=2.09 Se=2.22 N=1.77 P=2.15 As=2.24
Zr 4 O=1.928 F=1.846 Cl=2.33 Br=2.48 I=2.69 S=2.41 Se=2.53 N=2.11 P=2.52 As=2.57`;

const LENGTHS = new Map<string, Map<number, ReadonlyMap<string, number>>>();
for (const line of TABLE.split('\n')) {
  const [symbol, charge, ...pairs] = line.split(' ');
  const byCharge = LENGTHS.get(symbol!) ?? new Map<number, ReadonlyMap<string, number>>();
  byCharge.set(
    Number(charge),
    new Map(
      pairs.map((pair) => {
        const [other, length] = pair.split('=');
        return [other!, Number(length)];
      }),
    ),
  );
  LENGTHS.set(symbol!, byCharge);
}

/** How fast a bond becomes weaker with its length, in ångströms. The same for all bonds. */
const SOFTNESS = 0.37;

/** The strength of a bond in electrons, or null for pairs that aren't in the table. */
export function bondValence(
  cation: string,
  charge: number,
  anion: string,
  distance: number,
): number | null {
  const byCharge = LENGTHS.get(cation);
  if (!byCharge) return null;
  // The charge itself, else the value for any charge, else the nearest one that is known.
  const charges = [...byCharge.keys()].sort((p, q) => far(p, charge) - far(q, charge));
  for (const one of charges) {
    const unit = byCharge.get(one)!.get(anion);
    if (unit !== undefined) return Math.exp((unit - distance) / SOFTNESS);
  }
  return null;
}

const far = (listed: number, charge: number) => (listed === 9 ? 0.5 : Math.abs(listed - charge));

/** Ions further away add next to nothing. In ångströms. */
const REACH = 4.5;

/**
 * The strengths of all bonds from an atom to ions of the other charge, added up. It should be
 * close to the atom's charge. Null where there are no charges, a pair isn't in the table, or
 * there is a hydrogen, whose bonds follow a rule of their own.
 */
export function valenceSum(crystal: Crystal, atom: Atom): number | null {
  const { charge, occupants, occupancy } = atom.site;
  if (!charge) return null;
  let sum = 0;
  for (const near of within(crystal, atom.position, REACH)) {
    const other = near.atom.site;
    if ((other.charge ?? 0) * charge >= 0) continue;
    if (atom.site.element === 'H' || (other.element === 'H' && near.distance < 1.5)) return null;
    for (const p of occupants)
      for (const q of other.occupants) {
        const [plus, minus] = charge > 0 ? [p, q] : [q, p];
        const valence = bondValence(plus.element, plus.charge ?? 9, minus.element, near.distance);
        if (valence === null) return null;
        sum += (valence * p.occupancy * q.occupancy) / occupancy;
      }
  }
  return sum;
}

/** How unequal the bonds of an atom are: the mean difference from their mean, in percent. */
export function lengthSpread(neighbours: readonly Neighbour[]): number {
  if (neighbours.length === 0) return 0;
  const mean = neighbours.reduce((sum, one) => sum + one.distance, 0) / neighbours.length;
  const off = neighbours.reduce((sum, one) => sum + Math.abs(one.distance - mean), 0);
  return (100 * off) / neighbours.length / mean;
}
