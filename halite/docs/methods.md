# How Halite works out its numbers

Every number on the screen is calculated from the crystal's cell, symmetry and atoms. This page says how, where the constants come from, and where the method ends.

## The crystal

| Number | How |
| --- | --- |
| Atoms in the cell | Each atom in the file is put through all symmetry operations. Copies nearer than 0.12 Å to each other are one atom. Operations come from the file. If it has none, they come from the name, number or Hall symbol of its space group (S. R. Hall, _Acta Cryst._ A37, 1981). |
| Formula and Z | The atoms in the cell, divided by the largest whole number that leaves whole numbers. Library entries use the formula that people write. |
| Density | The mass of the cell's atoms divided by its volume, with N<sub>A</sub> = 6.02214076 × 10²³. |
| Charges | From the file or the library. If neither has them, Halite combines the usual charges of the elements so that they add up to zero, and marks the result as a guess. |
| Shares in the cell | An atom on a face counts half, on an edge a quarter, at a corner an eighth. An atom is on a side when it is within 1 % of the cell's edge from it. |

## Neighbours

- **Ions:** atoms of the other charge, up to the largest gap between distances, and never beyond 1.7 times the nearest one.
- **Metals:** atoms up to the first gap of more than 10 %. Body-centred iron therefore has 8 neighbours, not 8 + 6.
- **Molecules and nets of nonmetals:** atoms within 1.2 times the sum of the covalent radii.
- You can set the distance for any pair of elements, and that comes before these rules.

The shape around an atom is the one from a list of common solids whose angles fit best. It has no name when none fits well. There is no single right rule for neighbours. In crystals with uneven distances, books differ too.

## Whether ions fit

A bond has the strength *s* = exp((R₀ − *d*) / 0.37 Å), where *d* is its length and R₀ the length of a bond of strength one for that pair of ions. The strengths around an ion, out to 4.5 Å, should add up to its charge. R₀ is from I. D. Brown and D. Altermatt, *Acta Cryst.* B41, 244 (1985), and N. E. Brese and M. O'Keeffe, *Acta Cryst.* B47, 192 (1991), as collected in the [table of I. David Brown](https://www.iucr.org/resources/data/datasets/bond-valence-parameters). The table's copyright notice is kept in `src/crystal/valence.ts`; it allows use without a fee for non-profit purposes. Nothing is shown for pairs that aren't in the table, or next to a hydrogen.

"Uneven by" is the mean difference of the distances from their mean, in percent.

## Sizes of atoms

| Kind | Source |
| --- | --- |
| Ionic | R. D. Shannon, _Acta Cryst._ A32, 751 (1976), by charge and number of neighbours; high-spin values |
| Metallic | Half the distance between touching atoms, from lattice constants in the _CRC Handbook of Chemistry and Physics_ |
| Covalent | Cordero et al., _Dalton Trans._ (2008) |
| Van der Waals | Bondi (1964); Mantina et al. (2009); about 2 Å for the rest |

Atoms have no hard edge. All of these are conventions that work well for distances.

## Packing

- **Close packing** is found where each atom of an element touches twelve others of it, at the right angles, in flat layers. A layer is cubic or hexagonal by the places of the layers under and over it.
- **Holes** are the gaps among four touching spheres (tetrahedral) and six (octahedral).
- **How full it is** is the volume of the spheres over that of the cell. For elements, the radius is half the shortest distance.
- **The radius-ratio limits** (0.155, 0.225, 0.414, 0.732 and 1) are geometry. As a rule for real salts they are often wrong, and the app says so.

## Planes

The spacing of (hkl) is one over the length of h**a**\* + k**b**\* + l**c**\*. Equal planes are those that the crystal's own symmetry turns into each other. For hexagonal crystals the fourth number is i = −(h + k).

A plane that holds *n* atoms of the cell has *n·d/V* atoms for each unit of area, where *d* is the spacing and *V* the volume of the cell.

Where a crystal splits is estimated from the bonds that cross a cut, each weighed by its strength as above (or 1 where that isn't known). For each plane with small indices, the cut goes where the least strength crosses it. This ignores charge on the new faces, and so gives (1 1 1) for zinc blende, which really splits along (1 1 0).

## Symmetry

Axes, mirrors and centres follow from the operations of the space group: each is split into its turn, the step along the axis or plane, and what stays in place. The site symmetry of an atom is the set of operations that leave it where it is, named by how many turns and mirrors of each kind it has. Times the number of copies in the cell, it gives the same number for every site, which is tested for all structures of the library.

The letters of Wyckoff positions are from the table of [spglib](https://github.com/spglib/spglib) (BSD licence, kept in `src/crystal/wyckoff-table.ts`), for the setting of each group that Halite uses. They depend on where the cell begins, so nothing is shown for a crystal in another setting.

## How atoms shake

A file gives the mean square displacement as a number or as a tensor, which each symmetry operation turns with the atom. The three axes of the ellipsoid are the root mean square displacements times 1.538, 2.500 or 3.368, so that it holds the atom for 50, 90 or 99 % of the time. "It shakes by about" gives the least and the most of them without this factor. Atoms that aren't in quite the same place in each cell add to these numbers too.

## The lamp and the lens

Both only change how a picture looks, and `set lamp off` and `set lens off` take them away. The lamp stands near the crystal, so what is close to it is brighter. Its colour is that of a glowing body from 1900 K (0, candlelight) to 6500 K (1, daylight), at half its strength, so that the elements can still be told apart by their colours. It throws shadows from what can be seen in the picture.

The lens is sharp at one distance: that of a few selected atoms, or else of what one sees around the middle of the picture. A finished picture is the mean of 64, each through another place in the lens. While things move, each frame is blurred by itself. On a slow device that blur is grainier until things are still.

## The shape of a grain

Each kind of face has a distance from the middle, and the shape is what is inside of all of them. For the shape with the fewest broken bonds, the distance is the strength of the bonds that a cut along the plane breaks (Wulff's construction), with nearest neighbours only and planes with small indices. Crystals of loose layers become a plate whose thickness is chosen and not worked out. For molecules there is no such shape here.

## X-ray powder patterns

1. **Which peaks:** all planes with a spacing above λ/2, at the angle from Bragg's law, λ = 2d sin θ.
2. **How strong:** the structure factor squared, summed over all planes at that angle, times (1 + cos² 2θ) / (sin² θ cos θ) for polarization and geometry.
3. **Scattering factors:** _International Tables for Crystallography_, volume C, section 4.3, as tabulated in pymatgen (MIT licence), turned into X-ray factors by the Mott–Bethe formula.
4. **Motion of the atoms:** the same B = 1 Å² for all.
5. **Width:** Scherrer's equation with K = 0.9 for the size of the crystals, and a fixed width for the instrument.
6. **Wavelengths:** the average of Kα₁ and Kα₂. For copper that is 1.5418 Å.

The strongest peak is set to 100. The pattern is that of a perfect powder: absorption, a preferred direction of the grains, anomalous scattering and background are left out. Against the reference patterns of the US National Bureau of Standards for seven substances, the tested peaks are within 0.15° and 10 points of intensity.

A measured pattern is stretched so that its lowest point is 0 and its highest is 100. A peak counts as unexplained if it stands out by 8 % and no calculated peak is within 0.35° of it. This is a hint, and not an identification.

## The reciprocal lattice

Each set of planes is a point at **h** = *h***a**\* + *k***b**\* + *l***c**\*, 1/*d* from the middle. Its size grows with the strength of the reflection, |F|² from the same factors as the powder pattern. Ewald's sphere has the radius 1/λ and goes through the middle; the beam comes along **a** before the crystal is turned about **c**. A point counts as on the sphere when it is within 0.006 Å⁻¹ of it. Real beams and crystals are a little uneven, so real points are this wide or wider.

## The piece of glass

Silica glass is a random network of 64 SiO₂ in a box that repeats, made by a computer: bonds of a crystal were switched at random, as F. Wooten, K. Winer and D. Weaire did for silicon in 1985, and the atoms were then let go to where the lengths and angles fit best. It has the density of silica (2.20 g/cm³), Si–O of 1.61 Å and Si–O–Si of 147° ± 14°. It is one of endlessly many, and not a measurement. The box repeats and the glass doesn't, so Halite gives no planes, and calculates the pattern for a grain of 1.4 nm. The hump then lies near 21°, where that of silica is measured.

## Where the structures come from

Each library entry names its publication and its number in the [Crystallography Open Database](https://www.crystallography.net/cod/), whose data are in the public domain. Zeolite A comes from the [Database of Zeolite Structures](https://www.iza-structure.org/databases/). Tests compare each entry's formula, Z, density and neighbours with textbook values.
