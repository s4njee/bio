export interface Entry {
  readonly id: string;
  readonly word: string;
  /** One plain sentence, for the tooltip. */
  readonly short: string;
  /** For those who want to know more. Other words in it are written as [[id|text]]. */
  readonly more: string;
  /** Commands that show it. */
  readonly show?: string;
}

export const GLOSSARY: readonly Entry[] = [
  {
    id: 'atom',
    word: 'Atom',
    short: 'The smallest piece of an element. Everything you can touch is made of atoms.',
    more: 'An atom has a heavy middle, the nucleus, with light electrons around it. About three million atoms side by side make one millimetre. Halite draws them as balls. Real atoms have no hard edge.',
  },
  {
    id: 'electron',
    word: 'Electron',
    short: 'A light, negatively charged particle that moves around the middle of an atom.',
    more: 'Electrons hold atoms together: they can be handed over, which makes [[ion|ions]], shared between two atoms, or shared by a whole crystal, as in [[metallic-bond|metals]].',
  },
  {
    id: 'ion',
    word: 'Ion',
    short: 'An atom with an electric charge, because it has lost or gained electrons.',
    more: 'Metal atoms tend to lose electrons and become positive (cations). Nonmetals tend to take them and become negative (anions). An anion is larger than its atom, and a cation smaller. The charges that Halite shows are the usual whole numbers; in a real crystal, the electrons aren’t handed over completely.',
  },
  {
    id: 'charge',
    word: 'Charge',
    short: 'Positive or negative. Opposite charges attract, equal ones push each other away.',
    more: 'The charges in a crystal add up to zero. That is what fixes the formula: two F⁻ are needed for each Ca²⁺ in fluorite.',
  },
  {
    id: 'element',
    word: 'Element',
    short: 'One kind of atom, such as iron, oxygen or gold.',
    more: 'There are 118 known elements. Each has a symbol of one or two letters: Fe is iron, from the Latin ferrum, and Na is sodium, from natrium.',
  },
  {
    id: 'compound',
    word: 'Compound',
    short: 'A material made of more than one element, in a fixed ratio.',
    more: 'Salt is a compound of sodium and chlorine. It behaves like neither of them: sodium burns in water, and chlorine is a poisonous gas.',
  },
  {
    id: 'formula',
    word: 'Formula',
    short: 'Which elements are in a material, and how many atoms of each.',
    more: 'In SiO₂ there are two oxygens for every silicon. In a [[crystal]] without molecules, the formula is only this ratio: there is no single piece “SiO₂” in quartz.',
  },
  {
    id: 'crystal',
    word: 'Crystal',
    short: 'A solid whose atoms are arranged in a pattern that repeats in all directions.',
    more: 'Most solids are crystals, even if you can’t tell: a piece of metal is made of many small ones. In glass and most plastics the atoms are not in a repeating pattern.',
  },
  {
    id: 'unit-cell',
    word: 'Unit cell',
    short:
      'The box that holds one piece of the pattern. Copies of it, side by side, make the whole crystal.',
    more: 'The three edges are called a, b and c, and the angles between them α, β and γ. There is always more than one box that would do. The usual one shows the [[symmetry]] best, even when a [[primitive-cell|smaller one]] exists.',
    show: 'open salt; repeat 1 1 1; cell on',
  },
  {
    id: 'primitive-cell',
    word: 'Primitive cell',
    short: 'The smallest box that still repeats to the whole crystal.',
    more: 'It holds just one [[lattice-point|lattice point]]. For salt it is a slanted box with a quarter of the cube’s volume.',
    show: 'open salt; primitive on',
  },
  {
    id: 'lattice',
    word: 'Lattice',
    short: 'The grid of points at which the pattern of a crystal repeats.',
    more: 'A lattice is only points, without atoms. Put the same group of atoms, the [[basis]], at each point and you have a crystal. There are just 14 kinds of lattice in three dimensions, found by Auguste Bravais in 1848.',
  },
  {
    id: 'lattice-point',
    word: 'Lattice point',
    short: 'One point of the grid. The surroundings of each are exactly the same.',
    more: 'Not every atom is on its own lattice point. In caesium chloride there is one point for each pair of atoms.',
  },
  {
    id: 'basis',
    word: 'Basis',
    short: 'The group of atoms that is repeated at every point of the lattice.',
    more: 'In copper it is one atom, in salt one sodium and one chlorine, and in sugar two whole molecules.',
  },
  {
    id: 'site',
    word: 'Site',
    short: 'A place in the crystal, together with all the places that symmetry makes equal to it.',
    more: 'Atoms of one element can be on several sites with different surroundings. In magnetite, iron is on two. Halite lists them on the left.',
  },
  {
    id: 'neighbours',
    word: 'Nearest neighbours',
    short: 'The atoms closest to an atom. How many there are is its coordination number.',
    more: 'Halite sorts the atoms around by distance, and stops where the largest gap comes. For ions, only those of the other charge count. In a few structures there is no clear gap, and books disagree about the number.',
    show: 'open salt; repeat 2 2 2; isolate 0@1:1:1',
  },
  {
    id: 'bond',
    word: 'Bond',
    short: 'What holds two atoms together. Pictures show it as a stick.',
    more: 'In diamond, a stick stands for a pair of shared electrons. In salt there is no such thing: charges attract in all directions, and the sticks only show who the [[neighbours|nearest neighbours]] are.',
  },
  {
    id: 'ionic-bond',
    word: 'Ionic bond',
    short: 'Opposite charges attract, and hold the crystal together.',
    more: 'Ionic crystals are hard but brittle: a push that moves a layer by one place brings equal charges next to each other, and the crystal splits.',
  },
  {
    id: 'covalent-bond',
    word: 'Covalent bond',
    short: 'Two atoms hold together by sharing electrons.',
    more: 'These bonds point in fixed directions. A crystal in which they go on in all directions, such as diamond, is very hard.',
  },
  {
    id: 'metallic-bond',
    word: 'Metallic bond',
    short: 'All atoms of a metal share their outer electrons, which can move through the crystal.',
    more: 'That is why metals conduct electricity and heat. It also doesn’t matter much which atom is next to which, so layers can slide and metals can be bent.',
  },
  {
    id: 'hydrogen-bond',
    word: 'Hydrogen bond',
    short:
      'A weak bond between a hydrogen atom of one molecule and an atom of another, such as oxygen.',
    more: 'It is about ten times weaker than the bonds inside a molecule. Hydrogen bonds hold ice and sugar together, and pair up the two strands of DNA.',
  },
  {
    id: 'polyhedron',
    word: 'Coordination polyhedron',
    short: 'The solid you get by joining the neighbours of an atom.',
    more: 'Six neighbours usually make an [[octahedron]], and four a [[tetrahedron]]. Many complicated crystals become clear when you only look at how these solids are joined: by corners, edges or faces.',
    show: 'open rutile; repeat 2 2 2; polyhedra Ti',
  },
  {
    id: 'octahedron',
    word: 'Octahedron',
    short:
      'A solid with eight triangles as faces and six corners, like two pyramids bottom to bottom.',
    more: 'It is named after its eight faces, but atoms sit at its six corners. An atom in an octahedron has six neighbours.',
    show: 'open salt; polyhedra Na',
  },
  {
    id: 'tetrahedron',
    word: 'Tetrahedron',
    short: 'A pyramid made of four triangles. It has four corners.',
    more: 'An atom in the middle of a tetrahedron has four neighbours, at angles of 109.5°.',
    show: 'open quartz; polyhedra Si',
  },
  {
    id: 'cuboctahedron',
    word: 'Cuboctahedron',
    short: 'A solid with twelve corners: a cube with its corners cut off.',
    more: 'The twelve neighbours of an atom in cubic close packing sit at its corners.',
  },
  {
    id: 'close-packing',
    word: 'Close packing',
    short: 'Balls stacked as tightly as possible. Each touches twelve others.',
    more: 'Greengrocers stack oranges like this. The balls fill 74 % of the space. Kepler guessed in 1611 that nothing is denser. The full proof took until 1998, and a computer checked every step of it by 2014.',
    show: 'stack ABC',
  },
  {
    id: 'layers-abc',
    word: 'Layers A, B and C',
    short: 'The three ways in which one close-packed layer can lie over another.',
    more: 'Each layer lies in the dips of the one below, and there are two sets of dips. ABAB… gives [[hcp|hexagonal]] close packing, and ABCABC… [[ccp|cubic]] close packing.',
    show: 'stack ABC',
  },
  {
    id: 'ccp',
    word: 'Cubic close packing',
    short: 'Close-packed layers in the order ABC. Copper, gold and aluminium are like this.',
    more: 'Seen from another side it is a cube with atoms at the corners and in the middle of each face, so it is also called face-centred cubic, fcc.',
    show: 'open copper; layers on; repeat 2 2 2',
  },
  {
    id: 'hcp',
    word: 'Hexagonal close packing',
    short: 'Close-packed layers in the order AB. Magnesium, zinc and titanium are like this.',
    more: 'Just as dense as cubic close packing. The third layer lies right over the first.',
    show: 'open magnesium; layers on; repeat 3 3 2',
  },
  {
    id: 'bcc',
    word: 'Body-centred cubic',
    short: 'Atoms at the corners of a cube and one in its middle. Iron is like this.',
    more: 'Each atom touches eight others, and 68 % of the space is filled. It is not close-packed.',
    show: 'open iron; style space-filling',
  },
  {
    id: 'hole',
    word: 'Hole',
    short: 'The gap between balls that are packed together. Small atoms can sit in it.',
    more: 'In close packing there are two kinds: [[octahedral-hole|octahedral]] holes among six balls, and smaller [[tetrahedral-hole|tetrahedral]] ones among four. Many compounds are a packing of large ions with small ones in the holes.',
    show: 'open copper; holes both',
  },
  {
    id: 'octahedral-hole',
    word: 'Octahedral hole',
    short: 'The gap among six balls. There is one for each ball.',
    more: 'A ball 0.414 times as large as the others just fits. If all of them are filled in a cubic packing, the result is the structure of salt.',
    show: 'open copper; holes octahedral',
  },
  {
    id: 'tetrahedral-hole',
    word: 'Tetrahedral hole',
    short: 'The gap among four balls. There are two for each ball.',
    more: 'A ball 0.225 times as large as the others just fits.',
    show: 'open copper; holes tetrahedral',
  },
  {
    id: 'packing-efficiency',
    word: 'Packing efficiency',
    short: 'How much of the space the balls fill.',
    more: 'Close packing fills 74 %, body-centred cubic 68 %, simple cubic 52 % and diamond only 34 %. It assumes that nearest neighbours just touch.',
  },
  {
    id: 'radius-ratio',
    word: 'Radius ratio',
    short: 'The size of the small ion divided by that of the large one.',
    more: 'It suggests how many large ions fit around a small one: four from 0.225, six from 0.414 and eight from 0.732. Treat it as a first guess. For simple salts of one-to-one, it is wrong about a third of the time or more.',
  },
  {
    id: 'symmetry',
    word: 'Symmetry',
    short:
      'What you can do to a pattern without changing how it looks, such as turning or mirroring it.',
    more: 'A cube looks the same after a quarter turn. In crystals only half, third, quarter and sixth turns are possible, because no others fit with a pattern that repeats. A list of all these steps is the crystal’s [[space-group|space group]].',
  },
  {
    id: 'space-group',
    word: 'Space group',
    short: 'The full list of a crystal’s symmetry, with a short name such as Fm3̅m.',
    more: 'There are 230 of them. The first letter tells the [[centring]], and the rest which turns and mirrors there are. A CIF file lists only a few atoms; the space group makes the others.',
    show: 'open salt; unique on',
  },
  {
    id: 'crystal-system',
    word: 'Crystal system',
    short:
      'The kind of box: cubic, tetragonal, orthorhombic, hexagonal, trigonal, monoclinic or triclinic.',
    more: 'It depends on the [[symmetry]] of the crystal and not only on the numbers: a box whose edges are equal by chance isn’t cubic.',
  },
  {
    id: 'centring',
    word: 'Centring',
    short: 'Where a cell has lattice points besides its corners.',
    more: 'P is none, I one in the middle of the body, F one in the middle of each face, and C one on two opposite faces.',
  },
  {
    id: 'fraction',
    word: 'Fractional coordinates',
    short: 'A place in the cell, in parts of its edges: 0.5, 0.5, 0.5 is the middle.',
    more: 'Adding or taking away a whole number leads to the same place in another cell.',
  },
  {
    id: 'formula-units',
    word: 'Z',
    short: 'How many times the formula is in one unit cell.',
    more: 'For salt Z is 4: a cell holds four sodium and four chlorine.',
  },
  {
    id: 'density',
    word: 'Density',
    short: 'How heavy a piece of a certain size is. Water has 1 gram per cubic centimetre.',
    more: 'For a crystal you can work it out from the unit cell alone: the mass of what is in it, divided by its volume. If the result fits the measured density, the cell is probably right.',
  },
  {
    id: 'angstrom',
    word: 'Ångström',
    short: 'A ten-millionth of a millimetre, written Å. Most atoms are one to five of them across.',
    more: 'One Å is 0.1 nanometres or 100 picometres. A hair is about 700,000 Å thick.',
  },
  {
    id: 'structure-type',
    word: 'Structure type',
    short: 'A way to arrange atoms, named after one material that has it.',
    more: 'Magnesium oxide has the “rock salt” structure: the same arrangement as salt with other atoms, other distances, and quite other properties.',
  },
  {
    id: 'plane',
    word: 'Lattice plane',
    short:
      'A flat cut through the lattice points. There are always many parallel ones, equally far apart.',
    more: 'Crystals split along some planes, grow faces along others, and scatter X-rays from all of them. Each set has three [[miller|numbers]] as its name.',
    show: 'open salt; plane 1 1 1 family',
  },
  {
    id: 'miller',
    word: 'Miller indices',
    short: 'Three whole numbers that name a set of parallel planes, such as (1 1 0).',
    more: 'Take the plane next to the origin, see where it cuts a, b and c in parts of the cell, and turn those fractions upside down. A plane that never meets an axis has a 0 there. A bar over a number means minus.',
    show: 'open salt; plane 1 1 0',
  },
  {
    id: 'spacing',
    word: 'Plane spacing',
    short: 'The distance d from one plane of a set to the next.',
    more: 'For a cubic crystal, d is the edge of the cell divided by √(h² + k² + l²). Planes with larger numbers are closer together.',
  },
  {
    id: 'direction',
    word: 'Direction [u v w]',
    short: 'The way from the origin to the point u, v, w cells along a, b and c.',
    more: 'In a cubic crystal, the direction with the same three numbers as a plane stands upright on it. In others it usually doesn’t.',
    show: 'open salt; direction 1 1 1',
  },
  {
    id: 'x-rays',
    word: 'X-rays',
    short:
      'Light of very short wavelength. It goes through soft matter, and shows where atoms are.',
    more: 'Waves only show things as large as their wavelength. That of X-rays is about as long as the distance between atoms.',
  },
  {
    id: 'wavelength',
    word: 'Wavelength',
    short: 'The distance from one crest of a wave to the next.',
    more: 'X-rays from a copper tube have 1.54 Å. Green light is 3,500 times longer.',
  },
  {
    id: 'diffraction',
    word: 'Diffraction',
    short: 'Waves that bounce off many atoms add up in some directions, and cancel in all others.',
    more: 'From the directions and strengths of these beams, one can work out where the atoms are. Nearly every structure in Halite was found like that.',
  },
  {
    id: 'bragg',
    word: 'Bragg’s law',
    short:
      'Waves from neighbouring planes add up when one travels a whole number of wavelengths further.',
    more: 'As a formula: nλ = 2d sin θ. λ is the [[wavelength]], d the [[spacing|distance between planes]], and θ the angle between the beam and the planes. William and Lawrence Bragg, father and son, shared the Nobel Prize for it in 1915.',
  },
  {
    id: 'powder-pattern',
    word: 'Powder pattern',
    short: 'How strongly a powder scatters X-rays at each angle: a fingerprint of the material.',
    more: 'A powder has small crystals lying in every direction, so that each set of planes finds some that lie right. Each gives a [[peak]].',
    show: 'open salt; peaks',
  },
  {
    id: 'peak',
    word: 'Peak',
    short: 'An angle at which a set of planes scatters X-rays together.',
    more: 'Its place tells the [[spacing|distance between the planes]], and its height which atoms lie on and between them. The angle is written 2θ, because it is measured from the beam that goes straight on.',
  },
  {
    id: 'absence',
    word: 'Missing peaks',
    short: 'Planes that should give a peak but don’t, because other atoms in between cancel it.',
    more: 'In a body-centred crystal, halfway between the (1 0 0) planes there is another layer just like them. Its waves are half a wavelength behind, and cancel the others exactly.',
  },
  {
    id: 'multiplicity',
    word: 'Multiplicity',
    short: 'How many sets of planes, equal by symmetry, add to one peak.',
    more: 'In a cubic crystal there are 6 planes like (1 0 0), 12 like (1 1 0) and 8 like (1 1 1).',
  },
  {
    id: 'occupancy',
    word: 'Occupancy',
    short: 'How often there is an atom at a place: 0.5 means in every other cell.',
    more: 'Two elements can also share a place at random, as in many alloys. Halite draws such an atom in two colours.',
  },
  {
    id: 'alloy',
    word: 'Alloy',
    short: 'A mixture of metals, such as bronze or steel.',
    more: 'The atoms of the other metal either take the places of the first one, or sit in the [[hole|holes]] between them, as carbon does in steel.',
  },
  {
    id: 'semiconductor',
    word: 'Semiconductor',
    short:
      'A material that conducts electricity a little, and more when it is warm or has the right impurities.',
    more: 'A chip works because one can decide where silicon conducts, by swapping about one atom in a million for another element.',
  },
  {
    id: 'perovskite',
    word: 'Perovskite',
    short: 'A structure of corner-sharing octahedra with a large atom in the room between them.',
    more: 'So many elements fit in that there are thousands of perovskites: magnets, superconductors, sensors and solar cells.',
    show: 'open perovskite; repeat 2 2 2',
  },
  {
    id: 'polymorph',
    word: 'Polymorphs',
    short: 'Different crystals of the same material.',
    more: 'Diamond and [[graphite]] are both only carbon. Titanium dioxide is found as rutile, anatase and brookite.',
  },
  {
    id: 'graphite',
    word: 'Graphite',
    short: 'Carbon in flat sheets. It is what pencils write with.',
    more: 'A single sheet of it is called graphene. The first was peeled off with sticky tape in 2004.',
    show: 'open graphite',
  },
  {
    id: 'cif',
    word: 'CIF file',
    short: 'The usual text file for a crystal structure.',
    more: 'It has the [[unit-cell|unit cell]], the [[symmetry]], and the atoms that aren’t copies of others. Journals and the Crystallography Open Database give them out. Drop one on Halite to open it.',
  },
  {
    id: 'van-der-waals',
    word: 'Van der Waals attraction',
    short: 'The weak pull that all atoms and molecules have on each other.',
    more: 'It holds the sheets of [[graphite]] and the molecules in dry ice together, and helps geckos to walk on ceilings.',
  },
  {
    id: 'defect',
    word: 'Defect',
    short: 'A place where the pattern of a crystal is broken.',
    more: 'An atom can be missing (a vacancy), be of another [[element]], or sit between the others. Every real crystal has some: when atoms shake, a few leave their place, and more of them the hotter it is. Halite draws single atoms like this without moving the ones around, which would shift a little.',
    show: 'open salt; repeat 2 2 2; defect remove 5@1:0:1',
  },
  {
    id: 'wyckoff',
    word: 'Wyckoff position',
    short: 'A name for a kind of place in the unit cell: how many copies it has, and a letter.',
    more: 'Symmetry makes copies of an atom. If it sits on a mirror or an axis, some copies fall together, and there are fewer. The International Tables list these places for each [[space-group|space group]], with the letter a for the most special. So 4a is a place with four copies. The letters depend on where the cell begins, and Halite only gives them for cells that begin where the tables do.',
  },
  {
    id: 'stacking-fault',
    word: 'Stacking fault',
    short: 'A layer that lies over the wrong dips, so that the order of the layers is broken.',
    more: 'In [[ccp|cubic]] packing the layers go ABCABC. If a part of the crystal slides into the next dips, there is one place where it goes ABCBC. All balls still have twelve neighbours, so it costs little, and bending a soft metal makes many of them. If the order turns around instead, ABCBA, the two halves are twins.',
    show: 'stack ABCABCBCABC',
  },
  {
    id: 'glass',
    word: 'Glass',
    short: 'A solid whose atoms have no pattern that repeats.',
    more: 'When a melt cools too fast for its atoms to find their places, it gets stiff as it is. Each [[atom]] still has the neighbours it wants, but there is no [[unit-cell|unit cell]], there are no planes, and X-rays give broad humps in place of sharp [[peak|peaks]].',
    show: 'open glass',
  },
  {
    id: 'shaking',
    word: 'Thermal ellipsoid',
    short: 'The space in which an atom shakes about its place.',
    more: 'Atoms never keep still, and the warmer they are, the more they shake. X-rays show how far, and in which directions. It is drawn as an ellipsoid that holds the atom for most of the time, here 90 %. An atom between two others moves mostly sideways, as it can’t easily come closer to either. Atoms that aren’t in quite the same place in each cell look as if they shook as well.',
    show: 'open quartz; style ellipsoids',
  },
  {
    id: 'reciprocal-lattice',
    word: 'Reciprocal lattice',
    short: 'A lattice with one point for each set of planes in the crystal.',
    more: 'The point lies in the direction that the planes face, and its distance from the middle is one divided by the distance between them. So what is large in the crystal is small here. Diffraction shows this lattice, not the one of the atoms, and crystallographers have to work their way back.',
    show: 'open salt; reciprocal layer c',
  },
  {
    id: 'ewald-sphere',
    word: 'Ewald’s sphere',
    short:
      'A sphere that tells which planes scatter X-rays when the crystal is turned in some way.',
    more: 'It goes through the middle of the [[reciprocal-lattice|reciprocal lattice]], and its radius is one divided by the [[wavelength]]. A point that lies on it fulfils Bragg’s law, and the beam goes from the middle of the sphere to that point. Paul Peter Ewald thought of it in 1913.',
    show: 'open salt; reciprocal turn 16',
  },
  {
    id: 'doping',
    word: 'Doping',
    short: 'Adding a very small amount of another element on purpose.',
    more: 'One phosphorus for every million silicon atoms makes silicon conduct electricity more than a million times better at room temperature. Phosphorus brings an [[electron]] more than silicon and is called a donor. Boron has one less, and leaves a hole that moves like a positive charge.',
    show: 'open silicon; repeat 2 2 2; defect swap 3@1:0:1 P',
  },
  {
    id: 'site-symmetry',
    word: 'Site symmetry',
    short: 'The ways to turn or mirror the crystal that leave this one atom where it is.',
    more: 'An atom in a very regular place, such as sodium in salt, has a long list: m3̅m stands for 48 ways. The more there are, the fewer copies of the atom the cell needs, and the two numbers multiplied are always the same in one crystal. Tables of [[space-group|space groups]] also give each kind of [[site]] a letter, which Halite doesn’t show.',
  },
  {
    id: 'wulff',
    word: 'Wulff shape',
    short: 'The shape of a crystal that costs the least energy for its size.',
    more: 'Atoms at a surface miss some of their neighbours, and that costs energy: more on some [[plane|planes]] than on others. In the best shape, each kind of face is as far from the middle as it costs energy. Halite counts the broken [[bond|bonds]], which is a simple estimate. It gives a cube for salt, and for gold a shape with eight large faces and six small ones.',
    show: 'open gold; grain bonds',
  },
];

const BY_ID = new Map(GLOSSARY.map((entry) => [entry.id, entry]));

export const lookUp = (id: string): Entry | null => BY_ID.get(id) ?? null;

export type Piece = string | { readonly id: string; readonly text: string };

/** Text with [[id]] or [[id|words]] in it, in pieces. */
export function readText(text: string): Piece[] {
  return text
    .split(/(\[\[[^\]]+\]\])/)
    .filter(Boolean)
    .map((part) => {
      const found = /^\[\[([^\]|]+)(?:\|([^\]]+))?\]\]$/.exec(part);
      if (!found) return part;
      const id = found[1]!;
      return { id, text: found[2] ?? id.replaceAll('-', ' ') };
    });
}
